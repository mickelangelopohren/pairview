import { useEffect, useState, type ReactElement } from 'react';
import { ClientContext } from './client/client-context.js';
import type { ReviewClient } from './client/review-client.js';
import { readSaved, save } from './common/storage.js';
import { ReviewPage } from './review/review-page.js';
import { useSettings } from './settings/settings.js';
import { StartPage } from './start/start-page.js';
import type { Target } from './start/target.js';
import '@git-diff-view/react/styles/diff-view.css';
import './styles/base.css';
import './styles/start.css';
import './styles/review.css';
import './styles/tree.css';
import './styles/file.css';
import './styles/code.css';

const TARGET_KEY = 'pairview-target';

interface AppProps {
  readonly client: ReviewClient;
}

export function App({ client }: AppProps): ReactElement {
  const [target, setTarget] = useState(readTarget);
  const [settings, changeSettings] = useSettings();

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  function chooseTarget(newTarget: Target | null): void {
    setTarget(newTarget);
    save(sessionStorage, TARGET_KEY, newTarget);
  }

  return (
    <ClientContext value={client}>
      {target === null ? (
        <StartPage onStart={chooseTarget} />
      ) : (
        <ReviewPage
          target={target}
          settings={settings}
          onChangeSettings={changeSettings}
          onLeave={() => {
            chooseTarget(null);
          }}
        />
      )}
    </ClientContext>
  );
}

// Reloading the page continues the same review.
function readTarget(): Target | null {
  return readSaved(sessionStorage, TARGET_KEY) as Target | null;
}
