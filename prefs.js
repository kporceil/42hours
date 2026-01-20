const { Gtk, Gio, GObject } = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();

function init() {
}

function buildPrefsWidget() {
    const settings = ExtensionUtils.getSettings('org.gnome.shell.extensions.heures42');

    // Main grid
    const prefsWidget = new Gtk.Grid({
        margin_top: 18,
        margin_bottom: 18,
        margin_start: 18,
        margin_end: 18,
        column_spacing: 12,
        row_spacing: 12,
        visible: true
    });

    let row = 0;

    // API 42 Title
    const apiLabel = new Gtk.Label({
        label: '<b>42 API Configuration</b>',
        use_markup: true,
        halign: Gtk.Align.START,
        visible: true
    });
    prefsWidget.attach(apiLabel, 0, row, 2, 1);
    row++;

    // Description
    const descLabel = new Gtk.Label({
        label: 'Create an application at https://profile.intra.42.fr/oauth/applications',
        halign: Gtk.Align.START,
        wrap: true,
        visible: true
    });
    prefsWidget.attach(descLabel, 0, row, 2, 1);
    row++;

    // Client ID
    const clientIdLabel = new Gtk.Label({
        label: 'Client ID:',
        halign: Gtk.Align.START,
        visible: true
    });
    prefsWidget.attach(clientIdLabel, 0, row, 1, 1);

    const clientIdEntry = new Gtk.Entry({
        hexpand: true,
        visible: true
    });
    settings.bind('client-id', clientIdEntry, 'text', Gio.SettingsBindFlags.DEFAULT);
    prefsWidget.attach(clientIdEntry, 1, row, 1, 1);
    row++;

    // Client Secret
    const clientSecretLabel = new Gtk.Label({
        label: 'Client Secret:',
        halign: Gtk.Align.START,
        visible: true
    });
    prefsWidget.attach(clientSecretLabel, 0, row, 1, 1);

    const clientSecretEntry = new Gtk.Entry({
        hexpand: true,
        visibility: false,
        visible: true
    });
    settings.bind('client-secret', clientSecretEntry, 'text', Gio.SettingsBindFlags.DEFAULT);
    prefsWidget.attach(clientSecretEntry, 1, row, 1, 1);
    row++;

    // User Login
    const loginLabel = new Gtk.Label({
        label: 'Login 42:',
        halign: Gtk.Align.START,
        visible: true
    });
    prefsWidget.attach(loginLabel, 0, row, 1, 1);

    const loginEntry = new Gtk.Entry({
        hexpand: true,
        visible: true
    });
    settings.bind('user-login', loginEntry, 'text', Gio.SettingsBindFlags.DEFAULT);
    prefsWidget.attach(loginEntry, 1, row, 1, 1);
    row++;

    // Separator
    const separator = new Gtk.Separator({
        orientation: Gtk.Orientation.HORIZONTAL,
        visible: true
    });
    prefsWidget.attach(separator, 0, row, 2, 1);
    row++;

    // Options Title
    const optionsLabel = new Gtk.Label({
        label: '<b>Options</b>',
        use_markup: true,
        halign: Gtk.Align.START,
        visible: true
    });
    prefsWidget.attach(optionsLabel, 0, row, 2, 1);
    row++;

    // Refresh Interval
    const refreshLabel = new Gtk.Label({
        label: 'Refresh interval (seconds):',
        halign: Gtk.Align.START,
        visible: true
    });
    prefsWidget.attach(refreshLabel, 0, row, 1, 1);

    const refreshSpin = new Gtk.SpinButton({
        adjustment: new Gtk.Adjustment({
            lower: 60,
            upper: 3600,
            step_increment: 30
        }),
        visible: true
    });
    settings.bind('refresh-interval', refreshSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
    prefsWidget.attach(refreshSpin, 1, row, 1, 1);
    row++;

    // Days to Exclude
    const daysExcludeLabel = new Gtk.Label({
        label: 'Days to exclude from monthly hours:',
        halign: Gtk.Align.START,
        visible: true
    });
    prefsWidget.attach(daysExcludeLabel, 0, row, 1, 1);

    const daysExcludeSpin = new Gtk.SpinButton({
        adjustment: new Gtk.Adjustment({
            lower: 0,
            upper: 31,
            step_increment: 1
        }),
        visible: true
    });
    settings.bind('days-to-exclude', daysExcludeSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
    prefsWidget.attach(daysExcludeSpin, 1, row, 1, 1);
    row++;

    // Separator
    const separator2 = new Gtk.Separator({
        orientation: Gtk.Orientation.HORIZONTAL,
        visible: true
    });
    prefsWidget.attach(separator2, 0, row, 2, 1);
    row++;

    // Info
    const infoLabel = new Gtk.Label({
        label: '<b>42 Hours Tracker</b>\nVersion 1.0',
        use_markup: true,
        halign: Gtk.Align.CENTER,
        visible: true
    });
    prefsWidget.attach(infoLabel, 0, row, 2, 1);

    return prefsWidget;
}
