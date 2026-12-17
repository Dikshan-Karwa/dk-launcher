/** Which Minecraft versions can be chosen, from Mojang's manifest and Fabric's. */
import type { VersionList } from '../../common/api';
import { request, type Fetch } from './files';

let cached: VersionList | null = null;

interface MojangVersionEntry {
  id: string;
  type: string;
  url?: string;
}

interface FabricGameVersionEntry {
  version: string;
  stable: boolean;
}

export async function listVersions(fetcher: Fetch): Promise<VersionList> {
  if (cached) return cached;
  try {
    const [mojang, fabric] = await Promise.all([
      request(fetcher, 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json').then(
        (r) => r.json() as Promise<{ versions: MojangVersionEntry[] }>,
      ),
      request(fetcher, 'https://meta.fabricmc.net/v2/versions/game').then(
        (r) => r.json() as Promise<FabricGameVersionEntry[]>,
      ),
    ]);

    const releases = mojang.versions
      .filter((v) => v.type === 'release' && /^\d+(\.\d+)+$/.test(v.id))
      .map((v) => v.id);

    const nonReleaseVanilla = mojang.versions
      .filter((v) => v.type !== 'release' && typeof v.id === 'string' && v.id.trim().length > 0)
      .map((v) => v.id);

    const fabricAllSet = new Set(fabric.map((v) => v.version));
    const stableFabricSet = new Set(fabric.filter((v) => v.stable).map((v) => v.version));
    const fabricUnstable = fabric
      .filter((v) => !v.stable && typeof v.version === 'string' && v.version.trim().length > 0)
      .map((v) => v.version);

    const nonReleaseFabric = Array.from(
      new Set([
        ...fabricUnstable,
        ...nonReleaseVanilla.filter((id) => fabricAllSet.has(id)),
      ]),
    );

    cached = {
      vanilla: Array.from(new Set(releases)),
      fabric: Array.from(new Set(releases.filter((id) => stableFabricSet.has(id)))),
      nonRelease: {
        vanilla: Array.from(new Set(nonReleaseVanilla)),
        fabric: nonReleaseFabric,
      },
    };
    return cached;
  } catch (error) {
    cached = null;
    throw error;
  }
}