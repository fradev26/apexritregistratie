/**
 * AddressAutocomplete — gecontroleerd adresveld met Mapbox suggesties.
 *
 * Gedrag:
 *  - Vrije tekst → debounced suggest call (350ms).
 *  - Klikken op suggestie → retrieve → onChange(Place).
 *  - Vrij typen zonder selectie → place blijft null (= ongeldig); parent kan
 *    submit blokkeren via aria-invalid.
 *  - "Mijn locatie" knop → reverse geocoding → Place.
 */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Crosshair, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  mapboxAutocomplete,
  mapboxRetrieve,
  mapboxReverse,
  newSessionToken,
  type MapsTransport,
  type Place,
  type Suggestion,
} from "@/lib/mapsClient";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Props {
  id?: string;
  value: Place | null;
  onChange: (place: Place | null) => void;
  placeholder?: string;
  proximity?: [number, number];
  className?: string;
  iconClassName?: string;
  showMyLocation?: boolean;
  transport?: MapsTransport;
}

export function AddressAutocomplete({
  id,
  value,
  onChange,
  placeholder,
  proximity,
  className,
  iconClassName,
  showMyLocation = true,
  transport,
}: Props) {
  const { t } = useTranslation();
  const [text, setText] = useState<string>(value?.address ?? "");
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const sessionToken = useRef<string>(newSessionToken());
  const abortRef = useRef<AbortController | null>(null);

  // Sync external value changes (bv. reset)
  useEffect(() => {
    setText(value?.address ?? "");
  }, [value?.address]);

  // Debounced autocomplete
  useEffect(() => {
    const q = text.trim();
    if (!q || (value && q === value.address)) {
      setSuggestions([]);
      return;
    }
    if (q.length < 3) {
      setSuggestions([]);
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const handle = setTimeout(async () => {
      setLoading(true);
      try {
        const { suggestions } = await mapboxAutocomplete(
          q,
          sessionToken.current,
          proximity,
          ctrl.signal,
          transport,
        );
        if (ctrl.signal.aborted) return;
        setSuggestions(suggestions);
        setOpen(suggestions.length > 0);
      } catch (e) {
        if (ctrl.signal.aborted) return;
        console.error("[AddressAutocomplete]", e);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(handle);
      ctrl.abort();
    };
  }, [text, proximity?.[0], proximity?.[1]]);

  const handleSelect = async (s: Suggestion) => {
    setOpen(false);
    try {
      const place = await mapboxRetrieve(s.id, sessionToken.current, transport);
      onChange(place);
      setText(place.address);
      // Nieuwe sessie voor volgende zoekactie (Mapbox best practice)
      sessionToken.current = newSessionToken();
    } catch (e) {
      console.error("[AddressAutocomplete] retrieve", e);
      toast.error(t("driver.newRide.routeUnavailable"));
    }
  };

  const handleMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error(t("driver.newRide.geoNotSupported"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const place = await mapboxReverse(pos.coords.longitude, pos.coords.latitude, transport);
          onChange(place);
          setText(place.address);
        } catch (e) {
          // Fallback: raw coords
          const place: Place = {
            address: `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          onChange(place);
          setText(place.address);
        } finally {
          setLocating(false);
        }
      },
      () => {
        toast.error(t("driver.newRide.geoFailed"));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  // Wanneer gebruiker tekst wijzigt na een geselecteerd adres → invalideren
  const handleTextChange = (v: string) => {
    setText(v);
    if (value && v !== value.address) onChange(null);
  };

  const isInvalid = text.trim().length > 0 && !value;

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <div className="relative">
            <MapPin className={cn("absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4", iconClassName)} />
            <Input
              id={id}
              value={text}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder={placeholder}
              maxLength={255}
              autoComplete="off"
              aria-invalid={isInvalid || undefined}
              className={cn("pl-9", className)}
              onFocus={() => suggestions.length > 0 && setOpen(true)}
            />
          </div>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="p-0 w-[--radix-popover-trigger-width] border-input bg-popover text-popover-foreground shadow-lg"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <Command shouldFilter={false}>
            <CommandList>
              {loading && (
                <div className="px-3 py-2 text-sm text-muted-foreground">
                  {t("common.loading")}
                </div>
              )}
              {!loading && suggestions.length === 0 && (
                <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
                  {t("driver.newRide.noResults")}
                </CommandEmpty>
              )}
              <CommandGroup>
                {suggestions.map((s) => (
                  <CommandItem
                    key={s.id}
                    value={s.id}
                    onSelect={() => handleSelect(s)}
                    className="cursor-pointer"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{s.label}</span>
                      <span className="text-xs text-muted-foreground">{s.address}</span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {isInvalid && (
        <p className="text-xs text-destructive">
          {t("driver.newRide.addressSelectFromList")}
        </p>
      )}

      {showMyLocation && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleMyLocation}
          disabled={locating}
          className="gap-1.5"
        >
          <Crosshair className="h-3.5 w-3.5" />
          {locating ? t("driver.newRide.locating") : t("driver.newRide.myLocation")}
        </Button>
      )}
    </div>
  );
}
