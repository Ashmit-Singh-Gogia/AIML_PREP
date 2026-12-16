import { readFileSync, writeFileSync } from 'node:fs'
import { readBank } from '../server/bank.ts'
// Keep the guest-only file outside the signed-in server's static directory.
const html = readFileSync('dist/index.html', 'utf8')
const asset = (name: string) => readFileSync('dist' + name, 'utf8')
const js = asset(html.match(/src="([^"]+\.js)"/)![1])
const css = asset(html.match(/href="([^"]+\.css)"/)![1])
const code = 'window.practiceBank=' + JSON.stringify(readBank()) + ';\n' + js
const output = html
  .replace(/<script[^>]*><\/script>/, '')
  .replace(/<link[^>]*>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => '<script type="module">' + code.replaceAll('</script', '<\\/script') + '</script></body>',
  )
writeFileSync('Practice.html', output)
