// Only used by Jest (Vite has its own compiler). Turns modern JS + JSX into code Jest can run.
module.exports = {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }], ['@babel/preset-react', { runtime: 'automatic' }]],
}
