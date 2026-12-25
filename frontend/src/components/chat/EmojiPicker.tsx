import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, Search, Smile, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  disabled?: boolean;
  className?: string;
}

type CategoryId = "recent" | "smileys" | "gestures" | "hearts" | "food";

interface EmojiEntry {
  emoji: string;
  keywords: string;
}

interface EmojiCategory {
  id: Exclude<CategoryId, "recent">;
  label: string;
  icon: string;
  items: EmojiEntry[];
}

const RECENT_STORAGE_KEY = "moji-recent-emojis";
const MAX_RECENT_EMOJIS = 16;

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "smileys",
    label: "Biểu cảm",
    icon: "😀",
    items: [
      { emoji: "😀", keywords: "cuoi vui smile happy grinning" },
      { emoji: "😃", keywords: "cuoi tuoi vui ve happy smile" },
      { emoji: "😄", keywords: "cuoi lon vui grin happy" },
      { emoji: "😁", keywords: "nhe rang cuoi beaming happy" },
      { emoji: "😆", keywords: "cuoi tit mat haha laugh" },
      { emoji: "😅", keywords: "cuoi guong mo hoi sweat relief" },
      { emoji: "😂", keywords: "cuoi ra nuoc mat haha lol joy" },
      { emoji: "🤣", keywords: "cuoi lan lon rofl haha" },
      { emoji: "😊", keywords: "hanh phuc ngai ngung blush smile" },
      { emoji: "😇", keywords: "thien than ngoan angel halo" },
      { emoji: "🙂", keywords: "mim cuoi nhe slight smile" },
      { emoji: "😉", keywords: "nhay mat wink flirt" },
      { emoji: "😍", keywords: "yeu thich mat tim heart eyes love" },
      { emoji: "🥰", keywords: "dang yeu hanh phuc love hearts" },
      { emoji: "😘", keywords: "hon gio kiss love" },
      { emoji: "😋", keywords: "ngon mieng them yum delicious" },
      { emoji: "😎", keywords: "ngau kinh ram cool sunglasses" },
      { emoji: "🤩", keywords: "nguong mo ngoi sao star eyes" },
      { emoji: "🥳", keywords: "tiec tung chuc mung party celebrate" },
      { emoji: "🤗", keywords: "om ap than thien hug warm" },
      { emoji: "🤔", keywords: "suy nghi thac mac think hmm" },
      { emoji: "😴", keywords: "buon ngu ngu ngon sleep zzz" },
      { emoji: "😮", keywords: "ngac nhien o wow surprised" },
      { emoji: "🥺", keywords: "nan ni thuong yeu pleading puppy" },
      { emoji: "😭", keywords: "khoc to buon qua cry sob" },
      { emoji: "😢", keywords: "buon khoc sad tear" },
      { emoji: "😤", keywords: "tuc gian kho chiu huff annoyed" },
      { emoji: "😡", keywords: "gian du nong nay angry mad" },
    ],
  },
  {
    id: "gestures",
    label: "Cử chỉ",
    icon: "👍",
    items: [
      { emoji: "👍", keywords: "thich dong y tuyet like thumbs up ok" },
      { emoji: "👎", keywords: "khong thich dislike thumbs down" },
      { emoji: "👌", keywords: "ok chuan nhat fine nice" },
      { emoji: "✌️", keywords: "hoa binh chien thang peace victory" },
      { emoji: "🤞", keywords: "cau may hy vong crossed fingers luck" },
      { emoji: "🤟", keywords: "yeu ban love you rock" },
      { emoji: "👋", keywords: "chao tam biet wave hello hi bye" },
      { emoji: "👏", keywords: "vo tay khen ngoi clap applause" },
      { emoji: "🙌", keywords: "hoan ho vui mung praise hooray" },
      { emoji: "🙏", keywords: "cam on xin chao cau nguyen please thanks pray" },
      { emoji: "🤝", keywords: "bat tay hop tac handshake deal" },
      { emoji: "💪", keywords: "manh me co len strong muscle" },
      { emoji: "🫶", keywords: "tha tim tay heart hands love" },
      { emoji: "👉", keywords: "chi phai point right" },
      { emoji: "👈", keywords: "chi trai point left" },
      { emoji: "☝️", keywords: "luu y mot y kien point up" },
      { emoji: "👊", keywords: "dam tay quyet tam fist bump" },
      { emoji: "✍️", keywords: "viet ghi chep write note" },
    ],
  },
  {
    id: "hearts",
    label: "Tim & Ký hiệu",
    icon: "💜",
    items: [
      { emoji: "❤️", keywords: "tim do yeu thuong red heart love" },
      { emoji: "💜", keywords: "tim tim moji purple heart love" },
      { emoji: "💗", keywords: "tim hong growing heart love" },
      { emoji: "💖", keywords: "tim lap lanh sparkling heart" },
      { emoji: "💙", keywords: "tim xanh duong blue heart" },
      { emoji: "💚", keywords: "tim xanh la green heart" },
      { emoji: "💛", keywords: "tim vang yellow heart" },
      { emoji: "🧡", keywords: "tim cam orange heart" },
      { emoji: "🖤", keywords: "tim den black heart" },
      { emoji: "🤍", keywords: "tim trang white heart" },
      { emoji: "💔", keywords: "tan vo dau long broken heart" },
      { emoji: "✨", keywords: "lap lanh tuyet dep sparkles magic" },
      { emoji: "🔥", keywords: "chay nong dinh cao fire hot lit" },
      { emoji: "⭐", keywords: "ngoi sao yeu thich star favorite" },
      { emoji: "🌟", keywords: "toa sang glowing star" },
      { emoji: "💯", keywords: "hoan hao tram diem hundred perfect" },
      { emoji: "🎉", keywords: "chuc mung phao giay party tada" },
      { emoji: "🎊", keywords: "le hoi confetti celebrate" },
      { emoji: "⚡", keywords: "nhanh nang luong lightning zap" },
      { emoji: "💬", keywords: "nhan tin binh luan chat bubble" },
      { emoji: "✅", keywords: "xong dong y check done" },
      { emoji: "❗", keywords: "quan trong chu y exclamation" },
      { emoji: "❓", keywords: "hoi thac mac question" },
      { emoji: "🎵", keywords: "am nhac bai hat music note" },
    ],
  },
  {
    id: "food",
    label: "Đồ ăn & Khác",
    icon: "☕",
    items: [
      { emoji: "☕", keywords: "ca phe uong coffee cafe" },
      { emoji: "🧋", keywords: "tra sua boba bubble tea" },
      { emoji: "🍵", keywords: "tra xanh matcha green tea" },
      { emoji: "🍜", keywords: "pho bun mi ramen noodle" },
      { emoji: "🍕", keywords: "pizza banh do an food" },
      { emoji: "🍔", keywords: "burger hamburger fast food" },
      { emoji: "🍟", keywords: "khoai tay chien fries snack" },
      { emoji: "🍰", keywords: "banh ngot sinh nhat cake dessert" },
      { emoji: "🎂", keywords: "banh sinh nhat birthday cake" },
      { emoji: "🍦", keywords: "kem lanh ice cream sweet" },
      { emoji: "🍓", keywords: "dau tay trai cay strawberry fruit" },
      { emoji: "🍉", keywords: "dua hau watermelon fruit" },
      { emoji: "🥑", keywords: "bo avocado healthy" },
      { emoji: "🍺", keywords: "bia nhau beer cheers" },
      { emoji: "🥤", keywords: "nuoc ngot uong drink cup" },
      { emoji: "🎁", keywords: "qua tang sinh nhat gift present" },
      { emoji: "💐", keywords: "hoa tang bouquet flower" },
      { emoji: "🌸", keywords: "hoa anh dao cherry blossom" },
      { emoji: "🌈", keywords: "cau vong tuoi dep rainbow" },
      { emoji: "☀️", keywords: "nang mat troi sun sunny" },
      { emoji: "🌙", keywords: "mat trang ngu ngon moon night" },
      { emoji: "🐶", keywords: "cho cun de thuong dog puppy" },
      { emoji: "🐱", keywords: "meo de thuong cat kitty" },
      { emoji: "🚀", keywords: "ten lua tang toc rocket launch" },
    ],
  },
];

const ALL_EMOJIS: EmojiEntry[] = EMOJI_CATEGORIES.flatMap((category) => category.items);

const EMOJI_KEYWORDS_MAP = new Map<string, string>(
  ALL_EMOJIS.map((entry) => [entry.emoji, entry.keywords])
);

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

function readRecentEmojis(): string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is string => typeof item === "string" && item.length > 0)
      .slice(0, MAX_RECENT_EMOJIS);
  } catch {
    return [];
  }
}

function writeRecentEmojis(emojis: string[]): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify(emojis.slice(0, MAX_RECENT_EMOJIS))
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function EmojiPicker({
  onSelect,
  disabled = false,
  className,
}: EmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryId>("smileys");
  const [searchQuery, setSearchQuery] = useState("");
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => readRecentEmojis());

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const normalizedQuery = normalizeSearchText(searchQuery);

  const visibleEmojis = useMemo(() => {
    if (normalizedQuery) {
      return ALL_EMOJIS.filter(
        (entry) =>
          entry.emoji.includes(searchQuery.trim()) ||
          normalizeSearchText(entry.keywords).includes(normalizedQuery)
      );
    }

    if (activeCategory === "recent") {
      return recentEmojis.map((emoji) => ({
        emoji,
        keywords: EMOJI_KEYWORDS_MAP.get(emoji) ?? "",
      }));
    }

    return (
      EMOJI_CATEGORIES.find((category) => category.id === activeCategory)?.items ?? []
    );
  }, [activeCategory, normalizedQuery, recentEmojis, searchQuery]);

  const handleToggle = () => {
    if (disabled) {
      return;
    }
    setOpen((prev) => {
      const next = !prev;
      if (next && recentEmojis.length > 0 && activeCategory === "smileys") {
        setRecentEmojis(readRecentEmojis());
      }
      return next;
    });
  };

  const handleEmojiClick = (emoji: string) => {
    onSelect(emoji);
    setRecentEmojis((prev) => {
      const next = [emoji, ...prev.filter((item) => item !== emoji)].slice(
        0,
        MAX_RECENT_EMOJIS
      );
      writeRecentEmojis(next);
      return next;
    });
  };

  const activeCategoryLabel = normalizedQuery
    ? `Kết quả tìm kiếm (${visibleEmojis.length})`
    : activeCategory === "recent"
      ? "Gần đây"
      : (EMOJI_CATEGORIES.find((category) => category.id === activeCategory)?.label ??
        "");

  return (
    <div ref={containerRef} className={cn("relative inline-flex", className)}>
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="icon"
        disabled={disabled}
        onClick={handleToggle}
        aria-label="Chọn biểu tượng cảm xúc"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "text-muted-foreground hover:text-foreground",
          open && "bg-accent text-accent-foreground"
        )}
      >
        <Smile className="size-5" />
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label="Bảng chọn biểu tượng cảm xúc"
          className="bg-popover text-popover-foreground border-border animate-in fade-in-0 zoom-in-95 absolute right-0 bottom-full z-50 mb-2 flex w-72 flex-col overflow-hidden rounded-xl border shadow-xl duration-150 sm:w-80"
        >
          <div className="border-border border-b p-2">
            <div className="relative flex items-center">
              <Search className="text-muted-foreground pointer-events-none absolute left-2.5 size-3.5" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Tìm biểu tượng cảm xúc..."
                aria-label="Tìm biểu tượng cảm xúc"
                className="bg-muted/70 text-foreground placeholder:text-muted-foreground focus-visible:ring-ring/50 h-8 w-full rounded-lg pr-7 pl-8 text-xs outline-none focus-visible:ring-2"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Xóa tìm kiếm"
                  className="text-muted-foreground hover:text-foreground absolute right-2 cursor-pointer rounded-sm p-0.5 transition-colors"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Danh mục biểu tượng cảm xúc"
            className="border-border flex items-center gap-1 border-b px-2 py-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!normalizedQuery && activeCategory === "recent"}
              aria-label="Gần đây"
              title="Gần đây"
              onClick={() => {
                setSearchQuery("");
                setActiveCategory("recent");
              }}
              className={cn(
                "flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md transition-colors",
                !normalizedQuery && activeCategory === "recent"
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Clock className="size-4" />
            </button>
            {EMOJI_CATEGORIES.map((category) => {
              const isSelected = !normalizedQuery && activeCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={category.label}
                  title={category.label}
                  onClick={() => {
                    setSearchQuery("");
                    setActiveCategory(category.id);
                  }}
                  className={cn(
                    "flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md text-base leading-none transition-colors",
                    isSelected
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-muted opacity-80 hover:opacity-100"
                  )}
                >
                  {category.icon}
                </button>
              );
            })}
          </div>

          <div className="px-2.5 pt-2 pb-1">
            <p className="text-muted-foreground text-[11px] font-medium">
              {activeCategoryLabel}
            </p>
          </div>

          <div className="max-h-56 min-h-40 overflow-y-auto px-2 pb-2">
            {visibleEmojis.length === 0 ? (
              <div className="text-muted-foreground flex h-36 flex-col items-center justify-center gap-1 text-center text-xs">
                <p>
                  {activeCategory === "recent" && !normalizedQuery
                    ? "Chưa có biểu tượng nào gần đây."
                    : "Không tìm thấy biểu tượng phù hợp."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-0.5 sm:grid-cols-8">
                {visibleEmojis.map((entry) => (
                  <button
                    key={entry.emoji}
                    type="button"
                    onClick={() => handleEmojiClick(entry.emoji)}
                    title={entry.keywords.split(" ").slice(0, 3).join(" ") || entry.emoji}
                    aria-label={entry.emoji}
                    className="hover:bg-accent focus-visible:ring-ring/50 flex size-8 cursor-pointer items-center justify-center rounded-md text-xl leading-none transition-transform outline-none hover:scale-110 focus-visible:ring-2 active:scale-95"
                  >
                    {entry.emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default EmojiPicker;
