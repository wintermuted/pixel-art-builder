import { createElement } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Shows the localized shared app switcher in the page footer. Its list refreshes from the shared
 * apps endpoint when the user first interacts with it.
 */
export default function AppSwitcherFooter(): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <footer className="pixel-footer">
      {createElement('wm-app-switcher', { label: t('appSwitcher.label') })}
    </footer>
  );
}
