const { GObject, St, Clutter, GLib, Gio, Soup } = imports.gi;
const Main = imports.ui.main;
const PanelMenu = imports.ui.panelMenu;
const PopupMenu = imports.ui.popupMenu;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();

const API_BASE = 'https://api.intra.42.fr';

const Indicator = GObject.registerClass(
class Indicator extends PanelMenu.Button {
    _init() {
        super._init(0.0, 'Hours42 Indicator', false);

        this._settings = ExtensionUtils.getSettings('org.gnome.shell.extensions.heures42');
        this._httpSession = new Soup.Session();
        this._httpSession.user_agent = 'Hours42-Extension/1.0';

        // Panel label
        this._label = new St.Label({
            text: 'Loading...',
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'panel-button'
        });
        this.add_child(this._label);

        // Popup menu
        this._buildMenu();

        // Refresh
        this._refresh();

        // Auto-refresh timer
        const interval = this._settings.get_int('refresh-interval');
        this._timeout = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, interval, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });

        // Refresh when settings change
        this._settingsChangedId = this._settings.connect('changed', () => {
            this._refresh();
        });
    }

    _buildMenu() {
        // Hours completed
        this._doneItem = new PopupMenu.PopupMenuItem('Hours completed: --', {
            reactive: false
        });
        this.menu.addMenuItem(this._doneItem);

        // Required hours
        this._requiredItem = new PopupMenu.PopupMenuItem('Required hours: --', {
            reactive: false
        });
        this.menu.addMenuItem(this._requiredItem);

        // Remaining hours
        this._remainingItem = new PopupMenu.PopupMenuItem('Remaining hours: --', {
            reactive: false
        });
        this.menu.addMenuItem(this._remainingItem);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // Refresh button
        const refreshItem = new PopupMenu.PopupMenuItem('Refresh');
        refreshItem.connect('activate', () => this._refresh());
        this.menu.addMenuItem(refreshItem);

        // Preferences button
        const settingsItem = new PopupMenu.PopupMenuItem('Preferences');
        settingsItem.connect('activate', () => {
            ExtensionUtils.openPrefs();
        });
        this.menu.addMenuItem(settingsItem);
    }

    _refresh() {
        const clientId = this._settings.get_string('client-id');
        const clientSecret = this._settings.get_string('client-secret');
        const userLogin = this._settings.get_string('user-login');

        if (!clientId || !clientSecret || !userLogin) {
            this._label.set_text('Config needed');
            return;
        }

        // Loading indicator
        this._label.set_text('⟳');

        this._getAccessToken(clientId, clientSecret, (token) => {
            if (!token) {
                this._label.set_text('Error: Auth');
                return;
            }

            this._getUserLogtimes(token, userLogin, (logtimes) => {
                if (!logtimes) {
                    this._label.set_text('Error: API');
                    return;
                }

                const actualHours = this._calculateHoursFromLogtimes(logtimes);
                const requiredHours = this._getWorkingHoursInCurrentMonth();
                const remaining = requiredHours - actualHours;

                // Update label
                this._label.set_text(`${this._formatHours(actualHours)}/${requiredHours}h`);

                // Update menu
                this._doneItem.label.set_text(`Hours completed: ${this._formatHours(actualHours)}`);
                this._requiredItem.label.set_text(`Required hours: ${requiredHours}h`);

                if (remaining > 0) {
                    this._remainingItem.label.set_text(`Remaining hours: ${this._formatHours(remaining)}`);
                } else {
                    this._remainingItem.label.set_text(`Ahead by: ${this._formatHours(-remaining)}`);
                }
            });
        });
    }

    _getAccessToken(clientId, clientSecret, callback) {
        const message = Soup.Message.new('POST', `${API_BASE}/oauth/token`);
        message.request_headers.append('Cache-Control', 'no-cache');

        const formData = `grant_type=client_credentials&client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}`;
        message.set_request('application/x-www-form-urlencoded', Soup.MemoryUse.COPY, formData);

        this._httpSession.queue_message(message, (session, msg) => {
            try {
                if (msg.status_code !== 200) {
                    log(`Hours42: HTTP error ${msg.status_code}`);
                    callback(null);
                    return;
                }

                const response = JSON.parse(msg.response_body.data);
                callback(response.access_token || null);
            } catch (error) {
                log(`Hours42: Error parsing token response: ${error}`);
                callback(null);
            }
        });
    }

    _getUserLogtimes(token, login, callback) {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();

        // Use Date.UTC to avoid timezone issues
        const startOfMonth = new Date(Date.UTC(year, month, 1, 0, 0, 0)).toISOString();
        const endOfMonth = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59)).toISOString();

        log(`Hours42: Fetching locations from ${startOfMonth} to ${endOfMonth}`);

        let allLocations = [];
        let page = 1;

        const fetchPage = () => {
            // Encode dates to avoid issues with special characters
            const encodedStart = encodeURIComponent(startOfMonth);
            const encodedEnd = encodeURIComponent(endOfMonth);
            const url = `${API_BASE}/v2/users/${encodeURIComponent(login)}/locations?page[size]=100&page[number]=${page}&range[begin_at]=${encodedStart},${encodedEnd}`;
            const message = Soup.Message.new('GET', url);
            message.request_headers.append('Authorization', `Bearer ${token}`);
            message.request_headers.append('Cache-Control', 'no-cache');

            this._httpSession.queue_message(message, (session, msg) => {
                try {
                    if (msg.status_code !== 200) {
                        log(`Hours42: HTTP error ${msg.status_code}`);
                        callback(null);
                        return;
                    }

                    const locations = JSON.parse(msg.response_body.data);

                    if (locations.length === 0) {
                        log(`Hours42: Fetched ${allLocations.length} total locations`);
                        callback(allLocations);
                    } else {
                        allLocations = allLocations.concat(locations);
                        log(`Hours42: Fetched page ${page} with ${locations.length} locations`);
                        page++;
                        fetchPage();
                    }
                } catch (error) {
                    log(`Hours42: Error parsing locations: ${error}`);
                    callback(null);
                }
            });
        };

        fetchPage();
    }

    _calculateHoursFromLogtimes(logtimes) {
        let totalSeconds = 0;
        let sessionsInProgress = 0;

        for (const location of logtimes) {
            if (location.begin_at) {
                if (location.end_at) {
                    // Completed session
                    const begin = new Date(location.begin_at);
                    const end = new Date(location.end_at);
                    const durationMs = end - begin;
                    totalSeconds += durationMs / 1000;
                } else {
                    // Session in progress (end_at is null)
                    sessionsInProgress++;
                    const begin = new Date(location.begin_at);
                    const now = new Date();
                    const durationMs = now - begin;
                    totalSeconds += durationMs / 1000;
                }
            }
        }

        const hours = totalSeconds / 3600;
        log(`Hours42: Calculated ${hours.toFixed(2)}h from ${logtimes.length} locations (${sessionsInProgress} in progress)`);
        return hours;
    }

    _getWorkingHoursInCurrentMonth() {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const holidays = this._getFrenchHolidays(year);
        let workingDays = 0;

        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dayOfWeek = date.getDay();

            const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
            const isHoliday = holidays.some(h => this._isSameDate(h, date));

            if (!isWeekend && !isHoliday) {
                workingDays++;
            }
        }

        // Subtract excluded days
        const daysToExclude = this._settings.get_int('days-to-exclude');
        workingDays = Math.max(0, workingDays - daysToExclude);

        return workingDays * 7;
    }

    _getFrenchHolidays(year) {
        const holidays = [];

        holidays.push(new Date(year, 0, 1));
        holidays.push(new Date(year, 4, 1));
        holidays.push(new Date(year, 4, 8));
        holidays.push(new Date(year, 6, 14));
        holidays.push(new Date(year, 7, 15));
        holidays.push(new Date(year, 10, 1));
        holidays.push(new Date(year, 10, 11));
        holidays.push(new Date(year, 11, 25));

        const easter = this._getEasterDate(year);
        holidays.push(new Date(easter.getTime() + 1 * 24 * 60 * 60 * 1000));
        holidays.push(new Date(easter.getTime() + 39 * 24 * 60 * 60 * 1000));
        holidays.push(new Date(easter.getTime() + 50 * 24 * 60 * 60 * 1000));

        return holidays;
    }

    _getEasterDate(year) {
        const f = Math.floor;
        const G = year % 19;
        const C = f(year / 100);
        const H = (C - f(C / 4) - f((8 * C + 13) / 25) + 19 * G + 15) % 30;
        const I = H - f(H / 28) * (1 - f(29 / (H + 1)) * f((21 - G) / 11));
        const J = (year + f(year / 4) + I + 2 - C + f(C / 4)) % 7;
        const L = I - J;
        const month = 3 + f((L + 40) / 44);
        const day = L + 28 - 31 * f(month / 4);
        return new Date(year, month - 1, day);
    }

    _isSameDate(date1, date2) {
        return date1.getFullYear() === date2.getFullYear() &&
               date1.getMonth() === date2.getMonth() &&
               date1.getDate() === date2.getDate();
    }

    _formatHours(decimalHours) {
        const hours = Math.floor(decimalHours);
        const minutes = Math.round((decimalHours - hours) * 60);
        return `${hours}h${minutes.toString().padStart(2, '0')}`;
    }

    destroy() {
        if (this._timeout) {
            GLib.Source.remove(this._timeout);
            this._timeout = null;
        }

        if (this._settingsChangedId) {
            this._settings.disconnect(this._settingsChangedId);
            this._settingsChangedId = null;
        }

        super.destroy();
    }
});

class Extension {
    constructor() {
        this._indicator = null;
    }

    enable() {
        this._indicator = new Indicator();
        Main.panel.addToStatusArea('hours42-indicator', this._indicator);
    }

    disable() {
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}

function init() {
    return new Extension();
}
