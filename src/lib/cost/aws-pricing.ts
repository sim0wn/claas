import { GetProductsCommand, PricingClient } from "@aws-sdk/client-pricing";

const regionLocations: Record<string, string> = {
  "ap-northeast-1": "Asia Pacific (Tokyo)",
  "ap-southeast-1": "Asia Pacific (Singapore)",
  "eu-central-1": "EU (Frankfurt)",
  "eu-west-1": "EU (Ireland)",
  "sa-east-1": "South America (Sao Paulo)",
  "us-east-1": "US East (N. Virginia)",
  "us-east-2": "US East (Ohio)",
  "us-west-1": "US West (N. California)",
  "us-west-2": "US West (Oregon)",
};

const cache = new Map<string, { expiresAt: number; value: number }>();

export async function getAwsHourlyPrice(input: {
  attributes: Record<string, string>;
  filters: Record<string, string>;
  region: string;
  serviceCode: string;
}): Promise<null | number> {
  const location = regionLocations[input.region];
  if (!location) return null;

  const key = JSON.stringify(input);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const client = new PricingClient({ region: "us-east-1" });
  const response = await client.send(
    new GetProductsCommand({
      Filters: [
        { Field: "location", Type: "TERM_MATCH", Value: location },
        ...Object.entries(input.filters).map(([Field, Value]) => ({
          Field,
          Type: "TERM_MATCH" as const,
          Value,
        })),
      ],
      MaxResults: 1,
      ServiceCode: input.serviceCode,
    }),
  );
  const price = parseOnDemandHourlyPrice(
    response.PriceList?.[0],
    input.attributes,
  );
  if (price !== null) {
    cache.set(key, { expiresAt: Date.now() + 15 * 60 * 1000, value: price });
  }
  return price;
}

function parseOnDemandHourlyPrice(
  raw: string | undefined,
  attributes: Record<string, string>,
): null | number {
  if (!raw) return null;
  const product = JSON.parse(raw) as {
    terms?: {
      OnDemand?: Record<
        string,
        {
          priceDimensions?: Record<string, { pricePerUnit?: { USD?: string } }>;
        }
      >;
    };
  };
  const dimensions = Object.values(product.terms?.OnDemand ?? {}).flatMap(
    (term) => Object.values(term.priceDimensions ?? {}),
  );
  const dimension = dimensions.find((item) => item.pricePerUnit?.USD);
  const dollars = Number(dimension?.pricePerUnit?.USD);
  if (!Number.isFinite(dollars)) return null;
  return dollars * (attributes.unit === "gb-month" ? 1 / (24 * 30) : 1);
}
