/**
 * Sprint 15 phase 9: the cards of the Settings landing page. Each links to the page that holds the setting; a level sees only the cards whose page it may open
 * (the same capability as the navigation entry, so a card never leads to a refusal). Pure data and one filter, tested without a browser.
 */
export interface HubCard {
  key: string;
  title: string;
  description: string;
  href: string;
  capability: string;
}

export interface HubGroup {
  title: string;
  cards: HubCard[];
}

export const SETTINGS_HUB: HubGroup[] = [
  {
    title: "How the platform looks",
    cards: [
      { key: "appearance", title: "Appearance", description: "The platform's name, default theme, accent colour and font.", href: "/settings/appearance", capability: "settings.read" },
      { key: "banner", title: "Platform banner", description: "One announcement bar above every seller storefront.", href: "/platform-banner", capability: "settings.read" },
    ],
  },
  {
    title: "Money",
    cards: [
      { key: "commission", title: "Commission", description: "Rates on online orders, what each store owes, and payouts.", href: "/commission", capability: "commission.read" },
      { key: "plans", title: "Plans", description: "Subscription plans, their prices and limits.", href: "/subscriptions", capability: "plans.read" },
    ],
  },
  {
    title: "People and records",
    cards: [
      { key: "users", title: "Admin users", description: "Who can sign in to this console, and at which level.", href: "/users", capability: "users.manage" },
      { key: "retention", title: "Retention", description: "Remove records past their keeping period, after a dry run.", href: "/retention", capability: "settings.write" },
    ],
  },
];

/** The groups a level can use; a group with no card left disappears. null (not known) keeps everything. */
export function visibleHubGroups(capabilities: readonly string[] | null): HubGroup[] {
  if (capabilities === null) return SETTINGS_HUB;
  return SETTINGS_HUB.map((group) => ({ ...group, cards: group.cards.filter((card) => capabilities.includes(card.capability)) })).filter((group) => group.cards.length > 0);
}
