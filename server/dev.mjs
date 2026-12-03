import { spawn } from 'node:child_process'

const npmCli = process.env.npm_execpath
if (!npmCli) throw new Error('Start the combined development server with `npm run dev:all`.')
const api = spawn(process.execPath, ['server/index.mjs'], { stdio: 'inherit' })
const vite = spawn(process.execPath, [npmCli, 'run', 'dev', '--', '--host', '127.0.0.1'], { stdio: 'inherit' })
function stop(code = 0) {
  api.kill(); vite.kill(); process.exit(code)
}
api.on('exit', (code) => { if (code !== null) stop(code) })
vite.on('exit', (code) => { if (code !== null) stop(code) })
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
