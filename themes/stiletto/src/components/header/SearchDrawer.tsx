import { MAX_SEARCH_LENGTH } from "@markaz/storefront-data";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "../../shared/components/primitives/sheet";
import { Button } from "../../shared/components/primitives/button";
import { Input } from "../../shared/components/primitives/input";
import { headerDictionary } from "../../shared/constants/dictionary";
import type { SearchDrawerData } from "../../types";
import { paths } from "../../adapters/paths";

export interface SearchDrawerProps {
  data?: SearchDrawerData;
}

export function SearchDrawer({ data }: SearchDrawerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const query = text.trim();
    if (query === "") return;
    setOpen(false);
    router.push(paths.searchFor(query));
  };
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={headerDictionary.searchTitle}
          data-source="partial" data-source-note="Popular collections come from the store's categories." data-section="search-drawer" className="hover:opacity-60 transition-opacity text-inherit"
        >
          <Search className="size-6 md:size-8" strokeWidth={1.25} />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full md:w-[450px] bg-[var(--nav-mobile-bg)] text-[var(--nav-mobile-text)] p-8 border-l border-[var(--nav-mobile-border)]"
      >
        <SheetTitle className="sr-only">{headerDictionary.searchTitle}</SheetTitle>
        <div className="flex justify-between items-center mb-8 border-b border-[var(--nav-mobile-border)] pb-4 mt-8">
          <form role="search" action={paths.search} onSubmit={submit} className="flex items-center gap-4 w-full">
            <button type="submit" aria-label="Search" className="relative tap-44 shrink-0">
              <Search className="w-[26px] h-[26px] opacity-70" strokeWidth={1.25} />
            </button>
            <Input
              type="text"
              name="q"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={MAX_SEARCH_LENGTH}
              autoComplete="off"
              enterKeyHint="search"
              aria-label={headerDictionary.searchPlaceholder}
              placeholder={headerDictionary.searchPlaceholder}
              className="border-none bg-transparent outline-none w-full font-sans text-xl shadow-none h-auto px-0 placeholder:text-[var(--nav-mobile-muted)] focus-visible:ring-0"
            />
          </form>
        </div>
        <div>
          <h4 className="font-sans text-[14px] text-[var(--nav-mobile-muted)] mb-6">
            {headerDictionary.popularCollectionsLabel}
          </h4>
          <div className="flex flex-col gap-4">
            {data?.popularCollections.map((collection) => (
              <Link
                key={collection}
                href={paths.searchFor(collection)}
                onClick={() => setOpen(false)}
                className="font-sans text-[16px] text-[var(--nav-mobile-text)] hover:opacity-60 transition-opacity"
              >
                {collection}
              </Link>
            ))}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
