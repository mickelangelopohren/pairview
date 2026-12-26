import { useEffect, useState, type ReactElement } from 'react';
import { ClientContext } from './client/client-context.js';
import type { ReviewClient } from './client/review-client.js';
import { readSaved, save } from './common/storage.js';
import { ReviewPage } from './review/review-page.js';
import { useSettings } from './settings/settings.js';
import { LinkedReview } from './start/linked-review.js';
import { StartPage } from './start/start-page.js';
import type { Target } from './start/target.js';
import '@git-diff-view/react/styles/diff-view.css';
import './styles/base.css';
import './styles/start.css';
import './styles/review.css';
import './styles/tree.css';
import './styles/file.css';
import './styles/code.css';
import './styles/preview.css';

const TARGET_KEY = 'pairview-target';

interface AppProps {
  readonly client: ReviewClient;
  // The review the page's address points to, which replaces the one open before.
  readonly linkedReviewId?: string | null;
}

export function App({ client, linkedReviewId = null }: AppProps): ReactElement {
  const [target, setTarget] = useState(readTarget);
  const [reviewIdToOpen, setReviewIdToOpen] = useState(linkedReviewId);
  const [settings, changeSettings] = useSettings();

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  function chooseTarget(newTarget: Target | null): void {
    setTarget(newTarget);
    save(sessionStorage, TARGET_KEY, newTarget);
  }

  function openLinkedReview(linkedTarget: Target): void {
    setReviewIdToOpen(null);
    chooseTarget(linkedTarget);
  }

  function chooseAnotherReview(): void {
    setReviewIdToOpen(null);
    chooseTarget(null);
  }

  function renderPage(): ReactElement {
    if (reviewIdToOpen !== null) {
      return (
        <LinkedReview
          reviewId={reviewIdToOpen}
          onOpen={openLinkedReview}
          onChooseAnother={chooseAnotherReview}
        />
      );
    }

    if (target === null) return <StartPage onStart={chooseTarget} />;

    return (
      <ReviewPage
        target={target}
        settings={settings}
        onChangeSettings={changeSettings}
        onLeave={() => {
          chooseTarget(null);
        }}
      />
    );
  }

  return <ClientContext value={client}>{renderPage()}</ClientContext>;
}

// Reloading the page continues the same review.
function readTarget(): Target | null {
  return readSaved(sessionStorage, TARGET_KEY) as Target | null;
}
