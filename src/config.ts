import { studionet } from "genlayer-js/chains";

/**
 * DocDrift targets GenLayer Studio Dev (chain 61997), the network the portal
 * expects for Explorer submissions. genlayer-js 1.1.8 only ships `studionet`
 * (61999), so the dev chain is derived from it and the network fields are
 * overridden.
 */
const studioDev = {
  ...studionet,
  id: 61_997,
  name: "GenLayer Studio Devnet",
  rpcUrls: {
    default: {
      http: [import.meta.env.VITE_GENLAYER_RPC_URL ?? "https://studio-dev.genlayer.com/api"],
    },
  },
  blockExplorers: {
    default: {
      name: "GenLayer Studio Dev Explorer",
      url: import.meta.env.VITE_GENLAYER_EXPLORER_URL ?? "https://explorer-studio-dev.genlayer.com",
    },
  },
  consensusMainContract: "0xb7278A61aa25c888815aFC32Ad3cC52fF24fE575",
  consensusDataContract: "0x88B0F18613Db92Bf970FfE264E02496e20a74D16",
} as const;

const DEFAULT_ADDRESS = "0x134bCAf81003A3B3038E3928f3b9B8A9946636Ae";
const address = import.meta.env.VITE_DOCDRIFT_CONTRACT_ADDRESS ?? DEFAULT_ADDRESS;
if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error("Invalid contract address configuration");

export const CONFIG = {
  networkName: "Studio Dev",
  chain: studioDev,
  chainId: 61_997,
  contractAddress: address as `0x${string}`,
  rpcUrl: import.meta.env.VITE_GENLAYER_RPC_URL ?? "https://studio-dev.genlayer.com/api",
  explorerUrl: import.meta.env.VITE_GENLAYER_EXPLORER_URL ?? "https://explorer-studio-dev.genlayer.com",
  repoUrl: "https://github.com/milanoporte/docdrift",
  storageKey: "docdrift.selection.v1",
} as const;

export function shortenAddress(value: string): string {
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}