import { NEW_COPY } from "./copy";
import { Awning, ChatBubble, Coin, ParcelBox, PriceTag } from "./objects";

/** Each pain scene and the object drawn beside it. */
export const PAIN_OBJECT = {
  orders: ChatBubble,
  cod: Coin,
  parcels: ParcelBox,
  stock: PriceTag,
  developer: Awning,
} as const satisfies Record<(typeof NEW_COPY.pains)[number]["key"], React.ComponentType<{ className?: string }>>;

export const PAINS = NEW_COPY.pains;
