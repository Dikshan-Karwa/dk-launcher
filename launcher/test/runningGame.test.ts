import { describe, expect, it } from 'vitest';
import { matchInstance, publicServer } from '../src/main/runningGame';

const instances = [{ id: '1234', dir: 'C:\\Users\\A B\\AppData\\Roaming\\.dklauncher\\instances\\1234', label: 'Fabric 1.21.11' }];

describe('matchInstance', () => {
  it('finds the instance in a game command line, whatever the quotes and slashes', () => {
    const line = 'javaw.exe -Xmx4G net.minecraft.client.main.Main --gameDir "C:/Users/A B/AppData/Roaming/.dklauncher/instances/1234" --version x';
    expect(matchInstance(line, instances)?.label).toBe('Fabric 1.21.11');
  });

  it('ignores other Java programs', () => {
    expect(matchInstance('javaw.exe -jar other.jar --gameDir C:\\Users\\A B\\AppData\\Roaming\\.minecraft', instances)).toBeNull();
  });
});

describe('publicServer', () => {
  it('shows domain names without their port', () => {
    expect(publicServer('play.example.com')).toBe('play.example.com');
    expect(publicServer('MC.Server.IN:25565')).toBe('mc.server.in');
    expect(publicServer('server.online.')).toBe('server.online');
    expect(publicServer('a.b.xn--p1ai')).toBe('a.b.xn--p1ai');
  });

  it('never shows IP addresses or local network names', () => {
    const hidden = [
      '192.168.1.5', '10.0.0.2:25565', '172.16.3.4', '127.0.0.1', '49.36.10.20:25565', '[::1]:25565', 'fe80::1', '2001:db8::2',
      'localhost', 'localhost:25565', 'mypc', 'mypc.local', 'box.lan', 'server.home.arpa', 'nas.internal', 'fritz.box', '',
      'bad host.com', 'evil.com/path', 'x.com:999999',
    ];
    for (const address of hidden) expect(publicServer(address), address).toBeNull();
  });
});
