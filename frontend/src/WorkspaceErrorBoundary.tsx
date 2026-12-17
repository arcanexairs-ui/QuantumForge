import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { workspace: string; onReturn: () => void; children: ReactNode }
type State = { hasError: boolean }

export default class WorkspaceErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`QuantumForge workspace failure: ${this.props.workspace}`, error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="qf-workspace-failure" role="alert" aria-live="assertive">
          <div className="qf-workspace-failure-mark">!</div>
          <span className="panel-overline">WORKSPACE RECOVERY</span>
          <h2>This workspace encountered an error.</h2>
          <p>The rest of QuantumForge is protected. Return to the Command Center and try opening <b>{this.props.workspace}</b> again.</p>
          <div className="qf-workspace-failure-actions">
            <button className="primary-button" onClick={this.props.onReturn}>Return to Command Center</button>
            <button className="subtle-button" onClick={() => window.location.reload()}>Reload application</button>
          </div>
        </section>
      )
    }
    return this.props.children
  }
}
