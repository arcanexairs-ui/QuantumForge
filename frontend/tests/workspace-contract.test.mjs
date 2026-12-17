import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

const workspaces = [
  'Command Center',
  'Market & Data Lab',
  'Portfolio Construction',
  'Quantum Circuit Lab',
  'QAOA Research Lab',
  'Algorithm Comparison Lab',
  'Optimizer Runs',
  'Classical vs Quantum',
  'Risk Analytics',
  'Backtesting Lab',
  'Data Foundry',
  'Model Validation Lab',
  'Experiment Registry',
  'Settings & Docs',
]

test('all 14 workspaces are present in navigation and routed', () => {
  const app = read('src/App.tsx')
  for (const workspace of workspaces) {
    assert.ok(app.includes(`label: '${workspace}'`), `missing navigation item: ${workspace}`)
    assert.ok(app.includes(`active === '${workspace}'`), `missing workspace route: ${workspace}`)
  }
})

test('Command Center exposes every non-home workspace as a quick launch', () => {
  const commandCenter = read('src/CommandCenter.tsx')
  for (const workspace of workspaces.filter((name) => name !== 'Command Center')) {
    assert.ok(commandCenter.includes(`['${workspace}'`), `missing quick launch: ${workspace}`)
  }
})

test('dataset-aware workspaces read and submit the shared active dataset', () => {
  const modules = [
    'PortfolioConstruction.tsx',
    'OptimizerRuns.tsx',
    'BenchmarkLab.tsx',
    'RiskAnalytics.tsx',
    'BacktestingLab.tsx',
    'QAOAResearchLab.tsx',
    'AlgorithmComparisonLab.tsx',
  ]
  for (const module of modules) {
    const source = read(`src/${module}`)
    assert.ok(source.includes("qf-active-dataset"), `${module} does not read the shared dataset selection`)
    assert.ok(source.includes('dataset_id'), `${module} does not send dataset_id to the API`)
  }
  const foundry = read('src/DataFoundry.tsx')
  assert.ok(foundry.includes("localStorage.setItem('qf-active-dataset',selected)"))
})

test('3D workspace scenes retain an interactive camera control surface', () => {
  const scenes = [
    'CommandCenter.tsx',
    'MarketDataLab.tsx',
    'PortfolioConstruction.tsx',
    'QuantumScene.tsx',
    'QAOAResearchScene.tsx',
    'AlgorithmComparisonLab.tsx',
    'OptimizerRuns.tsx',
    'AmbientResearchScene.tsx',
    'RiskScene.tsx',
    'BacktestScene.tsx',
    'DataFoundryScene.tsx',
    'ValidationScene.tsx',
    'RegistryScene.tsx',
    'SettingsDocumentation.tsx',
  ]
  for (const scene of scenes) {
    const source = read(`src/${scene}`)
    assert.ok(source.includes('<Canvas'), `${scene} has no WebGL canvas`)
    assert.ok(source.includes('OrbitControls'), `${scene} has no camera interaction controls`)
  }
})

test('responsive stylesheet includes narrow-screen breakpoints and shrink-safe grids', () => {
  const css = read('src/styles.css')
  for (const width of ['1150px', '850px', '700px', '650px', '560px']) {
    assert.ok(css.includes(`max-width:${width}`), `missing responsive breakpoint: ${width}`)
  }
  assert.ok(css.includes('minmax(0,1fr)'), 'missing shrink-safe grid columns')
  assert.ok(css.includes('.qf-scene-toolbar'), 'missing circuit scene responsive controls')
})
