import * as THREE from 'three';
import { BlasterDefinition, OutfitDefinition } from '../types/game';

/**
 * Builds a composite 6-12 part 3D Nerf Blaster model oriented pointing along -Z
 * (forward) with handle near (0, 0, 0).
 */
export function buildBlasterModel(def: BlasterDefinition): THREE.Group {
  const group = new THREE.Group();

  const primaryMat = new THREE.MeshStandardMaterial({
    color: def.primaryColor,
    roughness: 0.35,
    metalness: def.archetype === 'prismatic' ? 0.55 : 0.15,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: def.secondaryColor,
    roughness: 0.65,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    roughness: 0.28,
    metalness: 0.25,
  });
  const darkGripMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.82,
    metalness: 0.05,
  });
  const orangeTipMat = new THREE.MeshStandardMaterial({
    color: '#FF5A1F',
    roughness: 0.3,
    metalness: 0.1,
    emissive: '#FF5A1F',
    emissiveIntensity: 0.12,
  });

  // 1. Grip (angled)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.1), darkGripMat);
  grip.position.set(0, -0.14, 0.1);
  grip.rotation.x = 0.22;
  grip.castShadow = true;
  group.add(grip);

  // 2. Trigger guard + trigger
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.11), secondaryMat);
  guard.position.set(0, -0.07, -0.01);
  group.add(guard);

  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.03), accentMat);
  trigger.position.set(0, -0.055, 0.01);
  trigger.rotation.x = 0.3;
  group.add(trigger);

  const lengthScale =
    def.archetype === 'compact'
      ? 0.42
      : def.archetype === 'revolver'
      ? 0.58
      : def.archetype === 'smg'
      ? 0.72
      : 0.92;

  // 3. Main receiver hull
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.16, lengthScale),
    primaryMat
  );
  body.position.set(0, 0.04, -lengthScale * 0.28);
  body.castShadow = true;
  group.add(body);

  // 4. Upper tactical slide / shroud
  const slide = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.065, lengthScale * 0.85),
    secondaryMat
  );
  slide.position.set(0, 0.135, -lengthScale * 0.26);
  slide.castShadow = true;
  group.add(slide);

  // 5. Tactical top rail
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.025, lengthScale * 0.55),
    darkGripMat
  );
  rail.position.set(0, 0.175, -lengthScale * 0.25);
  group.add(rail);

  // 6. Safety orange muzzle tip
  const muzzleZ = -lengthScale * 0.73;
  const muzzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.044, 0.09, 12),
    orangeTipMat
  );
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.06, muzzleZ);
  group.add(muzzle);

  // Archetype-specific silhouette details (Parts 7-11)
  if (def.archetype === 'revolver') {
    // Rotating dart drum
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 12), accentMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, 0.03, -0.24);
    drum.castShadow = true;
    group.add(drum);
  } else if (def.archetype === 'shotgun') {
    // Twin barrels + pump handle
    const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.5, 10), orangeTipMat);
    barrelL.rotation.x = Math.PI / 2;
    barrelL.position.set(-0.04, 0.07, -0.48);
    group.add(barrelL);

    const barrelR = barrelL.clone();
    barrelR.position.x = 0.04;
    group.add(barrelR);

    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.24), accentMat);
    pump.position.set(0, -0.05, -0.42);
    group.add(pump);
  } else if (def.archetype === 'crossbow') {
    // Bow limbs
    const limbL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.07), accentMat);
    limbL.position.set(-0.18, 0.08, -0.55);
    limbL.rotation.y = 0.38;
    group.add(limbL);

    const limbR = limbL.clone();
    limbR.position.x = 0.18;
    limbR.rotation.y = -0.38;
    group.add(limbR);

    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.24, 12), darkGripMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.21, -0.2);
    group.add(scope);
  } else if (def.archetype === 'dino') {
    // T-Rex dorsal crest teeth along top
    for (let i = 0; i < 4; i++) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 4), accentMat);
      crest.position.set(0, 0.2, -0.14 - i * 0.12);
      group.add(crest);
    }
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.13), accentMat);
    mag.position.set(0, -0.14, -0.28);
    mag.rotation.x = -0.15;
    group.add(mag);
  } else if (def.archetype === 'rifle' || def.archetype === 'smg' || def.archetype === 'prismatic') {
    // Magazine + shoulder stock + optic
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.22, 0.11), accentMat);
    mag.position.set(0, -0.13, -0.24);
    mag.rotation.x = -0.14;
    group.add(mag);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.28), secondaryMat);
    stock.position.set(0, 0.03, 0.24);
    group.add(stock);

    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.14), darkGripMat);
    optic.position.set(0, 0.21, -0.18);
    group.add(optic);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.15, 10),
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#38BDF8',
        emissiveIntensity: 0.4,
        roughness: 0.15,
        metalness: 0.8,
      })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.21, -0.18);
    group.add(lens);
  }

  // Side accent stripe
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.126, 0.03, lengthScale * 0.45),
    accentMat
  );
  stripe.position.set(0, 0.05, -lengthScale * 0.35);
  group.add(stripe);

  return group;
}

/**
 * Builds an articulated 3D Arena Character grounded at y = 0.
 * Returns { group, blasterMount, shieldMesh, radarRing }.
 */
export function buildCharacterModel(
  outfit: OutfitDefinition,
  blaster: BlasterDefinition,
  teamBadgeColor?: string
): {
  group: THREE.Group;
  blasterMount: THREE.Group;
  shieldMesh: THREE.Mesh;
  radarRing: THREE.Mesh;
} {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: outfit.primaryColor,
    roughness: 0.42,
    metalness: outfit.helmetStyle === 'prismatic' ? 0.5 : 0.15,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: outfit.secondaryColor,
    roughness: 0.68,
    metalness: 0.1,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: outfit.visorColor,
    emissive: outfit.visorColor,
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.75,
  });
  const badgeMat = new THREE.MeshStandardMaterial({
    color: teamBadgeColor || outfit.visorColor,
    emissive: teamBadgeColor || outfit.visorColor,
    emissiveIntensity: 0.3,
    roughness: 0.3,
  });

  // Boots + Legs (Pivot at bottom y=0)
  const bootGeo = new THREE.BoxGeometry(0.22, 0.22, 0.3);
  const bootL = new THREE.Mesh(bootGeo, trimMat);
  bootL.position.set(-0.16, 0.11, -0.02);
  bootL.castShadow = true;
  group.add(bootL);

  const bootR = new THREE.Mesh(bootGeo, trimMat);
  bootR.position.set(0.16, 0.11, -0.02);
  bootR.castShadow = true;
  group.add(bootR);

  const legGeo = new THREE.BoxGeometry(0.2, 0.56, 0.22);
  const legL = new THREE.Mesh(legGeo, suitMat);
  legL.position.set(-0.16, 0.48, 0);
  legL.castShadow = true;
  group.add(legL);

  const legR = new THREE.Mesh(legGeo, suitMat);
  legR.position.set(0.16, 0.48, 0);
  legR.castShadow = true;
  group.add(legR);

  // Torso Armor
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.36), suitMat);
  torso.position.set(0, 1.12, 0);
  torso.castShadow = true;
  group.add(torso);

  // Chest Team Plate
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.39), badgeMat);
  chestPlate.position.set(0, 1.18, 0);
  group.add(chestPlate);

  // Shoulder Pauldrons
  const padGeo = new THREE.BoxGeometry(0.22, 0.2, 0.32);
  const padL = new THREE.Mesh(padGeo, trimMat);
  padL.position.set(-0.4, 1.38, 0);
  padL.castShadow = true;
  group.add(padL);

  const padR = new THREE.Mesh(padGeo, trimMat);
  padR.position.set(0.4, 1.38, 0);
  padR.castShadow = true;
  group.add(padR);

  // Arms
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.18), suitMat);
  armL.position.set(-0.4, 1.06, -0.06);
  armL.rotation.x = 0.35;
  group.add(armL);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.18), suitMat);
  armR.position.set(0.4, 1.08, -0.16);
  armR.rotation.x = 1.15;
  group.add(armR);

  // Head + Helmet
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), suitMat);
  head.position.set(0, 1.72, 0);
  head.castShadow = true;
  group.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.1), visorMat);
  visor.position.set(0, 1.74, -0.2);
  group.add(visor);

  if (outfit.helmetStyle === 'sheriff') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 16), trimMat);
    brim.position.set(0, 1.94, 0);
    group.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.18, 12), suitMat);
    crown.position.set(0, 2.04, 0);
    group.add(crown);
  } else if (outfit.helmetStyle === 'knight' || outfit.helmetStyle === 'dino') {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.44), visorMat);
    crest.position.set(0, 1.99, 0);
    group.add(crest);
  } else if (outfit.helmetStyle === 'prismatic' || outfit.helmetStyle === 'cyber') {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.35), visorMat);
    fin.position.set(0, 1.97, 0.05);
    group.add(fin);
  }

  // Blaster mount on right hand
  const blasterMount = new THREE.Group();
  blasterMount.position.set(0.4, 1.14, -0.48);
  const blasterMesh = buildBlasterModel(blaster);
  blasterMesh.scale.setScalar(0.85);
  blasterMount.add(blasterMesh);
  group.add(blasterMount);

  // Super Shield Bubble (hidden unless active)
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 20, 16),
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      depthWrite: false,
    })
  );
  shieldMesh.position.set(0, 1.05, 0);
  shieldMesh.visible = false;
  group.add(shieldMesh);

  // Radar Highlight Ring (hidden unless revealed)
  const radarRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.92, 24),
    new THREE.MeshBasicMaterial({
      color: '#06B6D4',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  radarRing.rotation.x = -Math.PI / 2;
  radarRing.position.y = 0.06;
  radarRing.visible = false;
  group.add(radarRing);

  return { group, blasterMount, shieldMesh, radarRing };
}

export function buildTokenModel(): THREE.Group {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 0.14, 18),
    new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#EAB308',
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.75,
    })
  );
  outer.rotation.x = Math.PI / 2;
  g.add(outer);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24),
    new THREE.MeshStandardMaterial({
      color: '#FF5A1F',
      emissive: '#FF5A1F',
      emissiveIntensity: 0.6,
      roughness: 0.25,
    })
  );
  g.add(core);
  return g;
}

export function buildCactusModel(golden = false): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: golden ? '#FACC15' : '#16A34A',
    emissive: golden ? '#EAB308' : '#000000',
    emissiveIntensity: golden ? 0.35 : 0,
    roughness: golden ? 0.25 : 0.7,
    metalness: golden ? 0.65 : 0.05,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.0, 10), mat);
  trunk.position.y = 1.0;
  trunk.castShadow = true;
  g.add(trunk);

  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.8, 8), mat);
  armL.position.set(-0.46, 1.25, 0);
  armL.rotation.z = 0.35;
  g.add(armL);

  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.7, 8), mat);
  armR.position.set(0.46, 1.05, 0);
  armR.rotation.z = -0.35;
  g.add(armR);

  const flower = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#FF5A1F', emissive: '#FF5A1F', emissiveIntensity: 0.4 })
  );
  flower.position.y = 2.08;
  g.add(flower);
  return g;
}

export function buildZombieModel(isBrute = false): THREE.Group {
  const g = new THREE.Group();
  const scale = isBrute ? 1.38 : 1.0;
  const skinMat = new THREE.MeshStandardMaterial({
    color: isBrute ? '#65A30D' : '#84CC16',
    roughness: 0.72,
  });
  const ragMat = new THREE.MeshStandardMaterial({
    color: isBrute ? '#7C2D12' : '#334155',
    roughness: 0.85,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#EF4444',
    emissive: '#EF4444',
    emissiveIntensity: 0.9,
  });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.28), ragMat);
  legs.position.y = 0.38;
  g.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.75, 0.38), ragMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), skinMat);
  head.position.y = 1.72;
  head.castShadow = true;
  g.add(head);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.05), eyeMat);
  eyeL.position.set(-0.1, 1.76, -0.22);
  g.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  g.add(eyeR);

  // Outstretched zombie arms
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.18), skinMat);
  armL.position.set(-0.42, 1.25, -0.25);
  armL.rotation.x = Math.PI / 2.2;
  g.add(armL);
  const armR = armL.clone();
  armR.position.x = 0.42;
  g.add(armR);

  g.scale.setScalar(scale);
  return g;
}

export function buildTurretPodModel(): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.5, metalness: 0.4 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: '#FF5A1F', roughness: 0.3, emissive: '#FF5A1F', emissiveIntensity: 0.2 });

  const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 0.55, 6), baseMat);
  tripod.position.y = 0.275;
  g.add(tripod);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.5), orangeMat);
  head.position.y = 0.7;
  g.add(head);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.45, 10), baseMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.7, -0.38);
  g.add(barrel);

  return g;
}
