import * as THREE from 'three';
import type { SpellId } from '../types/game';
import { getSpellById } from '../spells/SpellRegistry';
import { interpolateTransform, type MultiplayerMode } from './multiplayerLogic';
import type { LoadedModelRig } from '../engine/AssetLoader';

export class RemoteFighterRig {
  public readonly group = new THREE.Group();

  private readonly cape: THREE.Mesh;
  private readonly trimMat: THREE.MeshStandardMaterial;
  private readonly auraOrb: THREE.Mesh;
  private readonly auraMat: THREE.MeshBasicMaterial;
  private readonly aegisDome: THREE.Mesh;
  private readonly badgeSprite: THREE.Sprite;
  private readonly badgeCanvas: HTMLCanvasElement;
  private readonly badgeTex: THREE.CanvasTexture;
  private readonly fallbackParts: THREE.Object3D[] = [];
  private glbFighter: LoadedModelRig | null = null;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private current = { x: 0, y: 0, z: -12, yaw: 0 };
  private target = { x: 0, y: 0, z: -12, yaw: 0 };
  private hp = 100;
  private lastBadgeHp = -1;
  private lastBadgeMode: MultiplayerMode = 'duel';
  private activeSpellId: SpellId = 'kon_fox';
  private charging = 0;
  private aegisActive = false;
  private mode: MultiplayerMode = 'duel';

  constructor() {
    this.group.visible = false;

    const cloakMat = new THREE.MeshStandardMaterial({
      color: 0x161926,
      roughness: 0.62,
      metalness: 0.25,
    });
    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.75,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xeed0bc,
      roughness: 0.7,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b2e,
      roughness: 0.5,
    });

    const torsoGeo = new THREE.CapsuleGeometry(0.24, 0.56, 8, 16);
    const torso = new THREE.Mesh(torsoGeo, cloakMat);
    torso.scale.set(1.18, 1.0, 0.72);
    torso.position.y = 1.2;

    const sashGeo = new THREE.TorusGeometry(0.27, 0.04, 8, 20);
    const sash = new THREE.Mesh(sashGeo, this.trimMat);
    sash.position.y = 0.88;
    sash.rotation.x = Math.PI * 0.5;

    const headGeo = new THREE.SphereGeometry(0.18, 16, 14);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.scale.set(0.92, 1.06, 0.96);
    head.position.y = 1.8;

    const hairGeo = new THREE.SphereGeometry(0.22, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.72);
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.set(0, 1.82, 0.03);
    hair.rotation.x = 0.28;

    const legGeo = new THREE.CapsuleGeometry(0.082, 0.56, 6, 12);
    const lLeg = new THREE.Mesh(legGeo, cloakMat);
    lLeg.position.set(-0.14, 0.42, 0);
    const rLeg = lLeg.clone();
    rLeg.position.x = 0.14;

    const capeGeo = new THREE.PlaneGeometry(0.95, 1.35, 2, 3);
    capeGeo.translate(0, -0.62, 0);
    const capeMat = new THREE.MeshStandardMaterial({
      color: 0x1c1428,
      emissive: 0x4c0519,
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.65,
    });
    this.cape = new THREE.Mesh(capeGeo, capeMat);
    this.cape.position.set(0, 1.62, 0.28);
    this.cape.rotation.x = 0.22;

    const groundRingGeo = new THREE.RingGeometry(0.58, 0.72, 28);
    groundRingGeo.rotateX(-Math.PI * 0.5);
    const groundRing = new THREE.Mesh(groundRingGeo, this.trimMat);
    groundRing.position.y = 0.05;

    // Active spell charge orb held in front of remote fighter
    const auraGeo = new THREE.SphereGeometry(0.32, 14, 12);
    this.auraMat = new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.auraOrb = new THREE.Mesh(auraGeo, this.auraMat);
    this.auraOrb.position.set(0.42, 1.32, -0.62);

    // Translucent Aegis barrier dome when remote player holds Susanoo/Aegis
    const aegisGeo = new THREE.IcosahedronGeometry(1.42, 1);
    const aegisMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
      depthWrite: false,
    });
    this.aegisDome = new THREE.Mesh(aegisGeo, aegisMat);
    this.aegisDome.position.y = 1.15;
    this.aegisDome.visible = false;

    // Overhead RIVAL/ALLY HP Sprite badge
    this.badgeCanvas = document.createElement('canvas');
    this.badgeCanvas.width = 256;
    this.badgeCanvas.height = 72;
    this.badgeTex = new THREE.CanvasTexture(this.badgeCanvas);
    this.badgeTex.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({
      map: this.badgeTex,
      transparent: true,
      depthTest: false,
    });
    this.badgeSprite = new THREE.Sprite(spriteMat);
    this.badgeSprite.position.set(0, 2.72, 0);
    this.badgeSprite.scale.set(2.4, 0.68, 1);

    this.group.add(torso, sash, head, hair, lLeg, rLeg, this.cape, groundRing, this.auraOrb, this.aegisDome, this.badgeSprite);
    this.fallbackParts.push(torso, sash, head, hair, lLeg, rLeg, this.cape);
    this.disposables.push(
      cloakMat, this.trimMat, skinMat, hairMat, capeMat, this.auraMat, aegisMat, spriteMat, this.badgeTex,
      torsoGeo, sashGeo, headGeo, hairGeo, legGeo, capeGeo, groundRingGeo, auraGeo, aegisGeo,
    );
    this.redrawBadge();
  }

  public attachGlbFighter(rig: LoadedModelRig): void {
    if (this.glbFighter) this.group.remove(this.glbFighter.scene);
    this.glbFighter = rig;
    for (const part of this.fallbackParts) part.visible = false;
    this.group.add(rig.scene);
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public setMode(mode: MultiplayerMode): void {
    this.mode = mode;
    const col = mode === 'coop' ? 0x10b981 : 0xf43f5e;
    this.trimMat.color.setHex(col);
    this.trimMat.emissive.setHex(col);
    this.redrawBadge();
  }

  public getPosition(): THREE.Vector3 {
    return this.group.position;
  }

  public snapTo(x: number, y: number, z: number, yaw: number): void {
    this.current = { x, y, z, yaw };
    this.target = { x, y, z, yaw };
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
  }

  public applyNetworkState(
    x: number,
    y: number,
    z: number,
    yaw: number,
    hp: number,
    spellId: SpellId,
    charging: number,
    aegis: boolean,
  ): void {
    this.target = { x, y, z, yaw };
    this.hp = Math.max(0, Math.min(100, Math.round(hp)));
    this.activeSpellId = spellId;
    this.charging = charging;
    this.aegisActive = aegis;
    if (this.hp !== this.lastBadgeHp || this.mode !== this.lastBadgeMode) {
      this.redrawBadge();
    }
  }

  private redrawBadge(): void {
    this.lastBadgeHp = this.hp;
    this.lastBadgeMode = this.mode;
    const ctx = this.badgeCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 72);

    ctx.fillStyle = 'rgba(10, 14, 24, 0.72)';
    ctx.strokeStyle = this.mode === 'coop' ? '#34d399' : '#fb7185';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(14, 8, 228, 54, 14);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.mode === 'coop' ? '#a7f3d0' : '#fecdd3';
    ctx.fillText(this.mode === 'coop' ? 'ALLY' : 'RIVAL', 128, 34);

    // Mini HP bar
    const pct = Math.max(0, Math.min(1, this.hp / 100));
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(34, 42, 188, 10);
    ctx.fillStyle = this.mode === 'coop' ? '#34d399' : '#fb7185';
    ctx.fillRect(34, 42, 188 * pct, 10);

    this.badgeTex.needsUpdate = true;
  }

  public update(dt: number, elapsed: number): void {
    if (!this.group.visible) return;
    const alpha = 1 - Math.exp(-14 * dt);
    this.current = interpolateTransform(this.current, this.target, alpha);
    this.group.position.set(this.current.x, this.current.y, this.current.z);
    this.group.rotation.y = this.current.yaw;

    this.cape.rotation.x = 0.22 + Math.sin(elapsed * 5.2) * 0.14;
    if (this.glbFighter) {
      this.glbFighter.update(dt);
    }
    const sp = getSpellById(this.activeSpellId);
    this.auraMat.color.setHex(sp.accentHex);
    const orbScale = this.charging > 0.05 ? 0.8 + this.charging * 1.45 : 0.48 + Math.sin(elapsed * 4.5) * 0.08;
    this.auraOrb.scale.setScalar(orbScale);
    this.aegisDome.visible = this.aegisActive;
    if (this.aegisActive) {
      this.aegisDome.rotation.y += dt * 1.4;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }
}
