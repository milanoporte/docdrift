import { createClient } from "genlayer-js";
import { TransactionHashVariant } from "genlayer-js/types";
import { CONFIG } from "../config";

export const readClient = createClient({ chain: CONFIG.chain, endpoint: CONFIG.rpcUrl });

export async function readDriftCheck(checkId: string): Promise<unknown> {
  return readClient.readContract({
    address: CONFIG.contractAddress,
    functionName: "get_check",
    args: [checkId],
    transactionHashVariant: TransactionHashVariant.LATEST_FINAL,
  });
}