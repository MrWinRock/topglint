import { Component, type ReactNode } from "react";
import { reportError } from "./errors";

interface State {
  /** The views crashed and wait to start again. */
  broken: boolean;
  /** Crashes so far; the key that remounts the views. */
  failures: number;
}

/** Restarts automatically up to this many times; afterward lets the user retry. */
const MAX_RESTARTS = 5;

/**
 * Catches a crash of the views below it: the error goes to the log, and the
 * views start again a moment later, instead of a frozen or empty window.
 */
export class Recover extends Component<{ where: string; children: ReactNode }, State> {
  state: State = { broken: false, failures: 0 };
  private retry: ReturnType<typeof setTimeout> | null = null;

  static getDerivedStateFromError(): Partial<State> {
    return { broken: true };
  }

  componentDidCatch(error: unknown) {
    reportError(error, this.props.where);
    if (this.state.failures < MAX_RESTARTS) {
      this.retry = setTimeout(() => this.setState((s) => ({ broken: false, failures: s.failures + 1 })), 500);
    }
  }

  componentWillUnmount() {
    if (this.retry) clearTimeout(this.retry);
  }

  render() {
    if (this.state.broken) {
      if (this.state.failures < MAX_RESTARTS) return null;
      return (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            padding: "8px 14px",
            borderRadius: 10,
            border: "1px solid rgba(214, 230, 255, 0.28)",
            background: "#0b1230",
            color: "#f7fafc",
            font: '600 12px/16px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif',
          }}
        >
          <span>Topglint ran into a problem.</span>
          <button
            type="button"
            onClick={() => this.setState({ broken: false, failures: 0 })}
            style={{
              height: 24,
              padding: "0 10px",
              border: 0,
              borderRadius: 6,
              background: "#38bdf8",
              color: "#061022",
              font: "inherit",
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </div>
      );
    }
    return (
      <div key={this.state.failures} style={{ display: "contents" }}>
        {this.props.children}
      </div>
    );
  }
}
