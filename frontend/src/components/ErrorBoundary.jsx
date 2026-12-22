import { Component } from 'react';
import { useLocation } from 'react-router-dom';
import PropTypes from 'prop-types';

class Boundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous) {
    // Moving to another page is a fresh start.
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="home-stack" role="alert">
        <h1 className="page-title">Something went wrong</h1>
        <p>This page could not be shown. Reload to try again, or pick another page from the menu.</p>
        <div>
          <button type="button" onClick={() => window.location.reload()}>Reload</button>
        </div>
      </div>
    );
  }
}

Boundary.propTypes = {
  children: PropTypes.node,
  resetKey: PropTypes.string,
};

/** Keeps a page that crashes, or fails to download, from blanking the whole app. */
const ErrorBoundary = ({ children }) => {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
};

ErrorBoundary.propTypes = {
  children: PropTypes.node,
};

export default ErrorBoundary;
