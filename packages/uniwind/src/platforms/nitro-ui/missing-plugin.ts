// NitroUI resolves the `nitro-ui` export condition. With the Uniwind plugin installed, `uniwind` never reaches this
// module, so getting here means the plugin is missing from the app's bundler config.
throw new Error(
    'Uniwind: add \'uniwind/nitro-ui\' to bundler.plugins in your app.json, NitroUI apps need the Uniwind bundler plugin',
)
