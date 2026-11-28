export type WalletProviderName = 'Phantom' | 'MetaMask' | 'WalletConnect' | 'TronLink';

export interface ConnectedWalletResult {
  provider: WalletProviderName;
  network: 'solana' | 'tron' | 'evm';
  address: string;
  detectedExtension: boolean;
}

declare global {
  interface Window {
    solana?: {
      isPhantom?: boolean;
      connect: () => Promise<{ publicKey: { toString: () => string } }>;
      signMessage?: (msg: Uint8Array, encoding: string) => Promise<{ signature: Uint8Array }>;
    };
    ethereum?: {
      isMetaMask?: boolean;
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
    };
    tronLink?: {
      request: (args: { method: string }) => Promise<{ code: number; message?: string }>;
    };
    tronWeb?: {
      ready?: boolean;
      defaultAddress?: { base58?: string };
    };
  }
}

export function detectInstalledWallets() {
  return {
    Phantom: Boolean(typeof window !== 'undefined' && window.solana?.isPhantom),
    MetaMask: Boolean(typeof window !== 'undefined' && window.ethereum?.isMetaMask),
    TronLink: Boolean(typeof window !== 'undefined' && (window.tronLink || window.tronWeb)),
    WalletConnect: true,
  };
}

export async function connectCryptoWallet(
  provider: WalletProviderName,
  fallbackAddress?: string
): Promise<ConnectedWalletResult> {
  if (provider === 'Phantom') {
    if (window.solana?.isPhantom) {
      const resp = await window.solana.connect();
      return {
        provider: 'Phantom',
        network: 'solana',
        address: resp.publicKey.toString(),
        detectedExtension: true,
      };
    }
    if (fallbackAddress) {
      return {
        provider: 'Phantom',
        network: 'solana',
        address: fallbackAddress,
        detectedExtension: false,
      };
    }
    throw new Error('Phantom extension not detected. Enter your Solana public address manually or install Phantom.');
  }

  if (provider === 'TronLink') {
    if (window.tronLink?.request) {
      await window.tronLink.request({ method: 'tron_requestAccounts' });
    }
    if (window.tronWeb?.defaultAddress?.base58) {
      return {
        provider: 'TronLink',
        network: 'tron',
        address: window.tronWeb.defaultAddress.base58,
        detectedExtension: true,
      };
    }
    if (fallbackAddress) {
      return {
        provider: 'TronLink',
        network: 'tron',
        address: fallbackAddress,
        detectedExtension: false,
      };
    }
    throw new Error('TronLink extension not detected. Enter your TRON TRC20 address manually or unlock TronLink.');
  }

  if (provider === 'MetaMask') {
    if (window.ethereum?.request) {
      const accounts = (await window.ethereum.request({ method: 'eth_requestAccounts' })) as string[];
      if (accounts?.[0]) {
        return {
          provider: 'MetaMask',
          network: 'evm',
          address: accounts[0],
          detectedExtension: true,
        };
      }
    }
    if (fallbackAddress) {
      return {
        provider: 'MetaMask',
        network: 'evm',
        address: fallbackAddress,
        detectedExtension: false,
      };
    }
    throw new Error('MetaMask extension not detected. Enter your EVM address manually or install MetaMask.');
  }

  // WalletConnect compatible address link
  if (fallbackAddress && fallbackAddress.trim().length >= 20) {
    return {
      provider: 'WalletConnect',
      network: fallbackAddress.startsWith('T') ? 'tron' : fallbackAddress.startsWith('0x') ? 'evm' : 'solana',
      address: fallbackAddress.trim(),
      detectedExtension: true,
    };
  }
  throw new Error('Provide a valid WalletConnect-compatible address to pair.');
}
