import { queryOptions } from "@tanstack/react-query";
import { getMarket, listMarkets } from "./markets.functions";

export const marketsQuery = () => queryOptions({ queryKey: ["markets"], queryFn: () => listMarkets() });
export const marketQuery = (id: string) =>
  queryOptions({ queryKey: ["market", id], queryFn: () => getMarket({ data: { id } }) });
