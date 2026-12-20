// Regenerate the static notices after changes to dependencies or site fonts.
// Using checked-in text keeps the credits route independent of runtime FS access.
import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8').trim()
const libraries = [
  ['Three.js', 'three', 'https://threejs.org/'],
  ['Lucide and Feather', 'lucide-react', 'https://lucide.dev/license'],
  ['React and React DOM', 'react', 'https://react.dev/'],
  ['Next.js', 'next', 'https://nextjs.org/', 'license.md'],
].map(([name, pkg, url, file = 'LICENSE']) => ({
  name,
  url,
  notice: read('node_modules/' + pkg + '/' + file),
}))
if (libraries[2].notice !== read('node_modules/react-dom/LICENSE')) {
  throw new Error('React DOM notice changed. Add a separate entry.')
}
// Match the copyright fields in app/fonts/*-400.ttf, which are different
// versions from the ones distributed with the reel worker.
libraries.push({
  name: 'Inter and Fraunces',
  url: 'https://openfontlicense.org/',
  notice: [
    'Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)',
    'Copyright 2020 The Fraunces Project Authors (github.com/undercasetype/Fraunces)',
    read('reel_worker/fonts/OFL-inter.txt').split('\n').slice(1).join('\n'),
  ].join('\n'),
})
writeFileSync(
  new URL('../app/autolab/credits/notices.json', import.meta.url),
  JSON.stringify(libraries, null, 2) + '\n',
)
