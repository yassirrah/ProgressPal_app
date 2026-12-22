import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const TITLES = [
  [/^\/$/, 'Home'],
  [/^\/my-sessions/, 'My Sessions'],
  [/^\/activity-types/, 'Activity Types'],
  [/^\/feed/, 'Feed'],
  [/^\/friends/, 'Friends'],
  [/^\/challenges/, 'Challenges'],
  [/^\/plans/, 'Plans'],
  [/^\/account/, 'Account'],
  [/^\/users\//, 'Profile'],
  [/^\/sessions\//, 'Study room'],
  [/^\/login/, 'Log in'],
  [/^\/signup/, 'Sign up'],
];

/** Names the current page in the browser tab, history and screen readers. */
const PageTitle = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const match = TITLES.find(([pattern]) => pattern.test(pathname));
    document.title = match ? `${match[1]} · ProgressPal` : 'ProgressPal';
  }, [pathname]);

  return null;
};

export default PageTitle;
