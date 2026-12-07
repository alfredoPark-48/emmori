/**
 * Address suggestions from Google Places Autocomplete (New).
 *
 * The key stays here, on the server. The browser talks to our own route, so
 * the key is never shipped to a page and cannot be lifted from it.
 */

const ENDPOINT = "https://places.googleapis.com/v1/places:autocomplete";

export interface AddressSuggestion {
  /** The whole address, written into the field when chosen. */
  text: string;
  /** Street line, shown first in the list. */
  main: string;
  /** Neighbourhood, city, state: shown underneath. */
  secondary: string;
}

/** Absent key means the feature is simply off; the field still accepts typing. */
export const placesConfigured = () =>
  Boolean(process.env.GOOGLE_PLACES_API_KEY);

interface GoogleSuggestion {
  placePrediction?: {
    text?: { text?: string };
    structuredFormat?: {
      mainText?: { text?: string };
      secondaryText?: { text?: string };
    };
  };
}

export async function suggestAddresses(
  input: string,
  sessionToken: string,
): Promise<AddressSuggestion[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return [];

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      // Ask only for the fields used, so Google bills the cheaper tier.
      "X-Goog-FieldMask":
        "suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat",
    },
    body: JSON.stringify({
      input,
      // A Mexican shop: anything else is noise in the list.
      includedRegionCodes: ["mx"],
      languageCode: "es-MX",
      // Groups a person's keystrokes into one billable session.
      sessionToken,
    }),
    // A suggestion that arrives late is useless; fail fast instead.
    signal: AbortSignal.timeout(4000),
  });

  if (!response.ok) {
    console.error("[places] %s %s", response.status, await response.text());
    return [];
  }

  const body = (await response.json()) as { suggestions?: GoogleSuggestion[] };
  return (body.suggestions ?? [])
    .map((item) => item.placePrediction)
    .filter((prediction) => prediction?.text?.text)
    .slice(0, 6)
    .map((prediction) => ({
      text: prediction!.text!.text!,
      main: prediction!.structuredFormat?.mainText?.text ?? prediction!.text!.text!,
      secondary: prediction!.structuredFormat?.secondaryText?.text ?? "",
    }));
}
