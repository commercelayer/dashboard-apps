// @ts-check

/**
 * This script will replace all "version number" occurrences from React and ReactDOM urls so that it will point to the version set in the pnpm-workspace.yaml catalog.
 * Run it after every dependency bump: the `dep:*` scripts chain it.
 *
 * @example https://cdn.jsdelivr.net/npm/@commercelayer/drop-in.js@2/dist/drop-in/drop-in.esm.js
 * @example `https://esm.sh/react@19.3.0`
 * @example `https://esm.sh/react-dom@19.3.0`
 */

import { globSync, readFileSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"
import { readCatalogEntry } from "./workspace-catalog.mjs"

// the package.json files only say `catalog:`: the version is in pnpm-workspace.yaml
const reactVersion = readCatalogEntry("react")
const reactDOMVersion = readCatalogEntry("react-dom")

const tasks = [
  {
    from: /(https:\/\/esm\.sh\/react@)([0-9a-z.-]+)/g,
    to: `$1${reactVersion}`,
  },
  {
    from: /(https:\/\/esm\.sh\/react-dom@)([0-9a-z.-]+)/g,
    to: `$1${reactDOMVersion}`,
  },
]

try {
  const files = globSync(
    ["**/*.md*", "**/*.ts*", "**/*.mts*", "**/*.js*", "**/*.mjs*"],
    { exclude: (file) => file.split(path.sep).includes("node_modules") },
  ).filter((file) => statSync(file).isFile())

  const changed = [...new Set(files)].filter((file) => {
    const content = readFileSync(file, "utf8")
    const updated = tasks.reduce(
      (text, { from, to }) => text.replace(from, to),
      content,
    )
    if (updated === content) return false
    writeFileSync(file, updated)
    return true
  })

  if (changed.length > 0) {
    console.group('Updating "react" and "react-dom" versions:')
    changed.forEach((r) => {
      console.info("→", r)
    })
    console.groupEnd()
  }
} catch (error) {
  console.error("Error occurred:", error)
}
