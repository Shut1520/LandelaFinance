import { definePreview } from '@storybook/react-vite'
import addonA11y from '@storybook/addon-a11y';
import addonDocs from '@storybook/addon-docs';
import Catalogue from './Catalogue'
import '../src/styles/tokens/index.css'
import './catalogue.css'

const preview = definePreview({
  addons: [addonA11y(), addonDocs()],
  globalTypes: {
    apparence: {
      description: 'Thème du catalogue',
      toolbar: {
        icon: 'paintbrush',
        dynamicTitle: true,
        items: [
          { value: 'system', title: 'Système' },
          { value: 'light', title: 'Clair' },
          { value: 'dark', title: 'Sombre' },
        ],
      },
    },
  },
  initialGlobals: { apparence: 'system' },
  decorators: [(Story, contexte) => <Catalogue Story={Story} choix={contexte.globals.apparence} />],
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
    options: {
      storySort: { order: ['Accueil', 'Fondations', ['Couleurs', 'Thèmes', 'Typographie', 'Géométrie', 'Iconographie', 'Grilles']] },
    },
    controls: {
      matchers: {
       color: /(background|color)$/i,
       date: /Date$/i,
      },
    },
  },
});

export default preview;
