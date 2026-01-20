#!/bin/bash

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

EXTENSION_UUID="heures42@kporceil"
INSTALL_DIR="$HOME/.local/share/gnome-shell/extensions/$EXTENSION_UUID"
SOURCE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v gnome-shell &> /dev/null; then
    echo -e "${RED}Erreur: GNOME Shell n'est pas installé${NC}"
    exit 1
fi

GNOME_VERSION=$(gnome-shell --version | grep -oP '\d+\.\d+' | head -1)

required_files=("extension.js" "prefs.js" "metadata.json" "schemas/org.gnome.shell.extensions.heures42.gschema.xml")

for file in "${required_files[@]}"; do
    if [ ! -f "$SOURCE_DIR/$file" ]; then
        echo -e "${RED}Erreur: Fichier manquant: $file${NC}"
        exit 1
    fi
    echo -e "  ✓ $file"
done

if [ -d "$INSTALL_DIR" ]; then
    echo -e "\n${YELLOW}Extension déjà installée, désactivation...${NC}"
    gnome-extensions disable "$EXTENSION_UUID" 2>/dev/null || true
    echo -e "${YELLOW}Suppression de l'ancienne version...${NC}"
    rm -rf "$INSTALL_DIR"
fi

mkdir -p "$INSTALL_DIR/schemas"

cp "$SOURCE_DIR/extension.js" "$INSTALL_DIR/"
cp "$SOURCE_DIR/prefs.js" "$INSTALL_DIR/"
cp "$SOURCE_DIR/metadata.json" "$INSTALL_DIR/"
cp "$SOURCE_DIR/schemas/"*.xml "$INSTALL_DIR/schemas/"

if command -v glib-compile-schemas &> /dev/null; then
    glib-compile-schemas "$INSTALL_DIR/schemas/"
else
    echo -e "${RED}Erreur: glib-compile-schemas non trouvé${NC}"
    exit 1
fi

if [ "$XDG_SESSION_TYPE" = "wayland" ]; then
    echo -e "${YELLOW}Wayland détecté:${NC} Impossible de recharger automatiquement GNOME Shell"
    echo -e "Déconnectez-vous et reconnectez-vous pour voir l'extension"
else
    echo -e "${YELLOW}X11 détecté - Rechargement automatique de GNOME Shell...${NC}"
    echo -e "Voulez-vous recharger GNOME Shell maintenant? (o/N)"
    read -t 10 -n 1 -r REPLY || REPLY="o"
    echo -e ""

    if [[ $REPLY =~ ^[Oo]$ ]] || [[ -z $REPLY ]]; then
        killall -SIGQUIT gnome-shell 2>/dev/null || {
            echo -e "${RED}Erreur lors du rechargement. Utilisez Alt+F2 puis 'r'${NC}"
        }
        sleep 2
    else
        echo -e "${YELLOW}Rechargement annulé. Utilisez Alt+F2 puis 'r' pour recharger manuellement${NC}"
    fi
fi

gnome-extensions enable "$EXTENSION_UUID"
