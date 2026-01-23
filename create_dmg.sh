#!/bin/bash
# Create a DMG installer for Sony Backup

set -e

APP_NAME="Sony Backup"
DMG_NAME="SonyBackup-1.0.0-macOS"
VOLUME_NAME="Sony Backup"
APP_PATH="dist/${APP_NAME}.app"
DMG_PATH="dist/${DMG_NAME}.dmg"

# Check if app exists
if [ ! -d "$APP_PATH" ]; then
    echo "Error: $APP_PATH not found. Run 'just build' first."
    exit 1
fi

# Remove old DMG
rm -f "$DMG_PATH"

# Create staging directory
STAGING_DIR=$(mktemp -d)
echo "Staging in: $STAGING_DIR"

# Copy app to staging
cp -R "$APP_PATH" "$STAGING_DIR/"

# Create Applications symlink
ln -s /Applications "$STAGING_DIR/Applications"

# Create DMG from staging directory
echo "Creating DMG..."
hdiutil create \
    -volname "$VOLUME_NAME" \
    -srcfolder "$STAGING_DIR" \
    -ov \
    -format UDZO \
    "$DMG_PATH"

# Cleanup
rm -rf "$STAGING_DIR"

echo ""
echo "DMG created: $DMG_PATH"
ls -lh "$DMG_PATH"
