import * as THREE from 'three';
import type { AvatarConfig } from '../learning/types';
import type { MaterialPalette } from './materials';

export type TicoGesture = 'idle' | 'cheer' | 'celebrate' | 'encourage';

export interface HeroRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bodyMesh: THREE.Mesh;
  headGroup: THREE.Group;
  hatGroup: THREE.Group;
  updateAppearance: (avatar: AvatarConfig) => void;
}

export interface MascotRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tailGroup: THREE.Group;
}

const shadowGeo = new THREE.CircleGeometry(0.95, 16);

export function createContactShadow(mat: THREE.MeshBasicMaterial, scale = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(shadowGeo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  mesh.scale.setScalar(scale);
  return mesh;
}

function createRoundedBoxGeometry(w: number, h: number, d: number, r = 0.06): THREE.ExtrudeGeometry {
  const hw = Math.max(0.02, w / 2 - r);
  const hh = Math.max(0.02, h / 2 - r);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const depth = Math.max(0.04, d - r * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geo.center();
  return geo;
}

/**
 * Refined 16-part composite low-poly child explorer avatar with articulated limbs,
 * sculpted hair, collared vest + belt buckle, explorer pack, and expressive eyes.
 * Pivoted at bottom-center (y = 0).
 */
export function createHeroAvatar(palette: MaterialPalette, initial: AvatarConfig): HeroRig {
  const group = new THREE.Group();

  const shirtMat = new THREE.MeshStandardMaterial({
    color: initial.shirtColor,
    roughness: 0.72,
    metalness: 0.04,
    flatShading: true,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    flatShading: true,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
    flatShading: true,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.52,
    flatShading: true,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.48,
    flatShading: true,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: initial.backpackColor || '#eab308',
    roughness: 0.64,
    flatShading: true,
  });
  const packTrimMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.55,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: initial.skinColor || '#fcd5b5',
    roughness: 0.68,
    metalness: 0.02,
    flatShading: true,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: initial.hairColor || '#7c4a21',
    roughness: 0.86,
    flatShading: true,
  });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    roughness: 0.75,
    flatShading: true,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    flatShading: true,
  });

  // Articulated Legs + Sneakers (hip pivot y = 0.56)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.56, 0);

    const thigh = new THREE.Mesh(createRoundedBoxGeometry(0.27, 0.44, 0.27, 0.04), pantsMat);
    thigh.position.y = -0.22;

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.06, 0.29), collarMat);
    cuff.position.y = -0.42;

    const shoeBody = new THREE.Mesh(createRoundedBoxGeometry(0.3, 0.14, 0.38, 0.03), shoeMat);
    shoeBody.position.set(0, -0.49, 0.04);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.05, 0.39), collarMat);
    sole.position.set(0, -0.535, 0.04);

    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.1), collarMat);
    toeCap.position.set(0, -0.5, 0.2);

    legPivot.add(thigh, cuff, shoeBody, sole, toeCap);
    return legPivot;
  };

  const leftLeg = makeLeg(-0.2);
  const rightLeg = makeLeg(0.2);

  // Torso (chamfered jacket body + belt + collar)
  const bodyMesh = new THREE.Mesh(createRoundedBoxGeometry(0.78, 0.74, 0.5, 0.06), shirtMat);
  bodyMesh.position.set(0, 0.93, 0);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.09, 8), collarMat);
  collar.position.set(0, 1.31, 0.02);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.52), beltMat);
  belt.position.set(0, 0.62, 0);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), palette.gold);
  buckle.position.set(0, 0.62, 0.26);

  // Layered Explorer Backpack + Flap + Rolled Bedroll
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0, 0.95, -0.34);
  const packMain = new THREE.Mesh(createRoundedBoxGeometry(0.56, 0.54, 0.24, 0.04), packMat);
  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.27), packMat);
  packFlap.position.set(0, 0.18, 0.01);
  const packClasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.06), palette.gold);
  packClasp.position.set(0, 0.08, -0.13);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.52, 8), packTrimMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.34, 0);
  backpackGroup.add(packMain, packFlap, packClasp, bedroll);

  // Articulated Arms + Sleeves + Skin Hands
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.22, 0);

    const sleeve = new THREE.Mesh(createRoundedBoxGeometry(0.23, 0.4, 0.23, 0.04), shirtMat);
    sleeve.position.y = -0.16;

    const hand = new THREE.Mesh(createRoundedBoxGeometry(0.19, 0.18, 0.19, 0.04), skinMat);
    hand.position.y = -0.41;

    armPivot.add(sleeve, hand);
    return armPivot;
  };

  const leftArm = makeArm(-0.52);
  const rightArm = makeArm(0.52);

  // Articulated Head Group (neck pivot y = 1.36)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.36, 0);

  const headMesh = new THREE.Mesh(createRoundedBoxGeometry(0.74, 0.68, 0.68, 0.09), skinMat);
  headMesh.position.y = 0.34;

  // Cute Ears
  const earGeo = new THREE.BoxGeometry(0.1, 0.18, 0.14);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.39, 0.33, 0);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.39, 0.33, 0);

  // Rosy Cheeks
  const cheekGeo = new THREE.BoxGeometry(0.12, 0.07, 0.04);
  const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
  leftCheek.position.set(-0.23, 0.24, 0.345);
  const rightCheek = new THREE.Mesh(cheekGeo, cheekMat);
  rightCheek.position.set(0.23, 0.24, 0.345);

  // Layered Expressive Eyes (sclera + iris + sparkle)
  const makeEye = (xOffset: number) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(xOffset, 0.36, 0.345);
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.03), eyeWhiteMat);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.04), palette.darkInk);
    iris.position.set(0, -0.01, 0.008);
    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.045), eyeWhiteMat);
    glint.position.set(0.025, 0.03, 0.012);
    eyeGrp.add(sclera, iris, glint);
    return eyeGrp;
  };

  const leftEye = makeEye(-0.16);
  const rightEye = makeEye(0.16);

  // Warm Smile
  const smileCenter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.03), palette.darkInk);
  smileCenter.position.set(0, 0.17, 0.348);
  const smileL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.03), palette.darkInk);
  smileL.position.set(-0.1, 0.19, 0.348);
  const smileR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.03), palette.darkInk);
  smileR.position.set(0.1, 0.19, 0.348);

  // Back/side sculpted hair base so all hats also show hair at the nape
  const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.18), hairMat);
  backHair.position.set(0, 0.42, -0.28);

  // Hat anchor on top of head
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.68, 0);

  headGroup.add(
    headMesh,
    leftEar,
    rightEar,
    leftCheek,
    rightCheek,
    leftEye,
    rightEye,
    smileCenter,
    smileL,
    smileR,
    backHair,
    hatGroup
  );

  const shadow = createContactShadow(palette.contactShadow, 0.78);

  group.add(
    shadow,
    leftLeg,
    rightLeg,
    bodyMesh,
    collar,
    belt,
    buckle,
    backpackGroup,
    leftArm,
    rightArm,
    headGroup
  );

  const rebuildHat = (hatId: AvatarConfig['hatId']) => {
    while (hatGroup.children.length > 0) {
      const child = hatGroup.children[0] as THREE.Mesh;
      hatGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
    }
    if (hatId === 'none') {
      const crownHair = new THREE.Mesh(createRoundedBoxGeometry(0.78, 0.2, 0.72, 0.04), hairMat);
      crownHair.position.set(0, 0.06, -0.02);
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.16), hairMat);
      bangs.position.set(0, -0.02, 0.31);
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), hairMat);
      tuft.position.set(0.12, 0.2, 0.1);
      tuft.rotation.z = -0.25;
      hatGroup.add(crownHair, bangs, tuft);
    } else if (hatId === 'cap') {
      const capMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, flatShading: true });
      const dome = new THREE.Mesh(createRoundedBoxGeometry(0.78, 0.24, 0.74, 0.05), capMat);
      dome.position.y = 0.08;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.07, 0.36), capMat);
      brim.position.set(0, 0.01, 0.44);
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8), palette.gold);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(0, 0.11, 0.38);
      hatGroup.add(dome, brim, badge);
    } else if (hatId === 'explorer') {
      const expMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78, flatShading: true });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.74, 0.08, 10), expMat);
      brim.position.y = 0.03;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 0.34, 10), expMat);
      top.position.y = 0.21;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.08, 10), palette.gold);
      band.position.y = 0.11;
      hatGroup.add(brim, top, band);
    } else if (hatId === 'wizard') {
      const wizMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.5, flatShading: true });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.07, 10), wizMat);
      brim.position.y = 0.03;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.82, 10), wizMat);
      cone.position.y = 0.44;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.42, 0.1, 10), palette.gold);
      band.position.y = 0.14;
      const starOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), palette.gold);
      starOrb.position.y = 0.88;
      hatGroup.add(brim, cone, band, starOrb);
    } else if (hatId === 'crown') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.18, 8), palette.gold);
      base.position.y = 0.09;
      hatGroup.add(base);
      const gemMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.2, flatShading: true });
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), palette.gold);
        spike.position.set(Math.cos(angle) * 0.3, 0.25, Math.sin(angle) * 0.3);
        hatGroup.add(spike);
      }
      const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), gemMat);
      centerGem.position.set(0, 0.1, 0.41);
      hatGroup.add(centerGem);
    }
  };

  rebuildHat(initial.hatId);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    bodyMesh,
    headGroup,
    hatGroup,
    updateAppearance(avatar: AvatarConfig) {
      shirtMat.color.set(avatar.shirtColor);
      skinMat.color.set(avatar.skinColor || '#fcd5b5');
      hairMat.color.set(avatar.hairColor || '#7c4a21');
      packMat.color.set(avatar.backpackColor || '#eab308');
      rebuildHat(avatar.hatId);
    },
  };
}

/**
 * Refined 14-part composite low-poly mascot "Tico": a cheerful blocky explorer bird
 * with Lathe plump torso, fanned tail feathers, shoulder-pivoted wings, scarf tails,
 * articulated head, 2-part smiling beak, rosy cheeks, and 3-feather crest.
 */
export function createMascotTico(palette: MaterialPalette): MascotRig {
  const group = new THREE.Group();
  const body = new THREE.Group();

  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.48, flatShading: true });
  const wingTipMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.45, flatShading: true });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.72, flatShading: true });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38, flatShading: true });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.75, flatShading: true });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, flatShading: true });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.7, flatShading: true });

  // Cute Bird Feet
  const footGeo = new THREE.BoxGeometry(0.18, 0.07, 0.24);
  const footL = new THREE.Mesh(footGeo, beakMat);
  footL.position.set(-0.18, 0.14, 0.06);
  const footR = new THREE.Mesh(footGeo, beakMat);
  footR.position.set(0.18, 0.14, 0.06);

  // Plump Lathe Torso
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.16),
    new THREE.Vector2(0.32, 0.2),
    new THREE.Vector2(0.44, 0.44),
    new THREE.Vector2(0.41, 0.78),
    new THREE.Vector2(0.28, 0.96),
    new THREE.Vector2(0.0, 1.0),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 8), tealMat);

  // Golden Cream Belly Patch
  const belly = new THREE.Mesh(createRoundedBoxGeometry(0.52, 0.56, 0.18, 0.05), bellyMat);
  belly.position.set(0, 0.54, 0.34);

  // Fanned 3-Feather Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.42, -0.38);
  const featherGeo = new THREE.BoxGeometry(0.16, 0.08, 0.42);
  const midFeather = new THREE.Mesh(featherGeo, wingTipMat);
  midFeather.position.set(0, 0.06, -0.18);
  midFeather.rotation.x = 0.28;
  const leftFeather = new THREE.Mesh(featherGeo, tealMat);
  leftFeather.position.set(-0.16, 0.03, -0.15);
  leftFeather.rotation.set(0.22, 0.35, 0);
  const rightFeather = new THREE.Mesh(featherGeo, tealMat);
  rightFeather.position.set(0.16, 0.03, -0.15);
  rightFeather.rotation.set(0.22, -0.35, 0);
  tailGroup.add(midFeather, leftFeather, rightFeather);

  // Cozy Red Scarf + Trailing Scarf End
  const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.14, 8), scarfMat);
  scarf.position.y = 0.96;
  const scarfEnd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.08), scarfMat);
  scarfEnd.position.set(0.28, 0.82, 0.22);
  scarfEnd.rotation.z = -0.25;

  // Articulated Shoulder-Pivoted Wings
  const makeWing = (side: -1 | 1) => {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.42, 0.82, 0);
    const upper = new THREE.Mesh(createRoundedBoxGeometry(0.14, 0.44, 0.34, 0.03), tealMat);
    upper.position.set(side * 0.05, -0.18, -0.02);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.28), wingTipMat);
    tip.position.set(side * 0.05, -0.38, -0.05);
    wingPivot.add(upper, tip);
    return wingPivot;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);

  // Articulated Head Group (neck pivot y = 1.02)
  const head = new THREE.Group();
  head.position.set(0, 1.02, 0);

  const headMesh = new THREE.Mesh(createRoundedBoxGeometry(0.66, 0.56, 0.6, 0.08), tealMat);
  headMesh.position.y = 0.28;

  // 3-Feather Tuft Crest
  const crestMain = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 4), beakMat);
  crestMain.position.set(0, 0.68, 0.02);
  const crestSub = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), bellyMat);
  crestSub.position.set(0, 0.62, -0.1);
  crestSub.rotation.x = -0.3;

  // Sculpted 2-Part Beak
  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 4), beakMat);
  upperBeak.rotation.x = Math.PI / 2;
  upperBeak.position.set(0, 0.25, 0.38);
  const lowerBeak = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.16), beakMat);
  lowerBeak.position.set(0, 0.18, 0.34);
  lowerBeak.rotation.x = 0.2;

  // Expressive Layered Eyes & Rosy Cheeks
  const makeBirdEye = (xOffset: number) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(xOffset, 0.33, 0.305);
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.03), eyeWhiteMat);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.04), palette.darkInk);
    iris.position.set(0, 0, 0.008);
    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.045), eyeWhiteMat);
    glint.position.set(0.025, 0.03, 0.012);
    eyeGrp.add(sclera, iris, glint);
    return eyeGrp;
  };
  const eyeL = makeBirdEye(-0.18);
  const eyeR = makeBirdEye(0.18);

  const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.03), cheekMat);
  cheekL.position.set(-0.24, 0.21, 0.305);
  const cheekR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.03), cheekMat);
  cheekR.position.set(0.24, 0.21, 0.305);

  head.add(headMesh, crestMain, crestSub, upperBeak, lowerBeak, eyeL, eyeR, cheekL, cheekR);

  body.add(footL, footR, torso, belly, tailGroup, scarf, scarfEnd, leftWing, rightWing, head);
  const shadow = createContactShadow(palette.contactShadow, 0.72);
  group.add(shadow, body);

  return { group, leftWing, rightWing, body, head, tailGroup };
}

/**
 * Composite 7-part customizable low-poly Village House.
 */
export function createVillageHouse(
  palette: MaterialPalette,
  wallColor: string,
  roofColor: string
): { group: THREE.Group; setColors: (wall: string, roof: string) => void } {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.82, flatShading: true });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.6, flatShading: true });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.18,
    metalness: 0.15,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
    flatShading: true,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.4, 4.0), palette.stone);
  base.position.y = 0.2;

  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.5, 3.6), wallMat);
  walls.position.y = 1.65;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.9, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.85;

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1, 0.55), palette.earthCliff);
  chimney.position.set(1.1, 3.9, -0.8);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.6, 0.18), palette.woodDark);
  doorFrame.position.set(0, 1.2, 1.82);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.4, 0.2), palette.wood);
  door.position.set(0, 1.12, 1.85);

  const winGeo = new THREE.BoxGeometry(0.8, 0.8, 0.18);
  const winL = new THREE.Mesh(winGeo, winMat);
  winL.position.set(-1.25, 1.75, 1.82);
  const winR = new THREE.Mesh(winGeo, winMat);
  winR.position.set(1.25, 1.75, 1.82);

  group.add(base, walls, roof, chimney, doorFrame, door, winL, winR);

  return {
    group,
    setColors(wall: string, roofC: string) {
      wallMat.color.set(wall);
      roofMat.color.set(roofC);
    },
  };
}

/**
 * Tall Village Fountain Landmark (5 parts) at the heart of the Hub Plaza.
 */
export function createVillageFountain(palette: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.55, 8), palette.stone);
  base.position.y = 0.28;
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.25, 8), palette.water);
  pool.position.y = 0.48;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 2.4, 6), palette.stone);
  pillar.position.y = 1.6;
  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.45, 0.45, 8), palette.stone);
  topBowl.position.y = 2.7;
  const topper = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), palette.gold);
  topper.position.y = 3.55;
  group.add(base, pool, pillar, topBowl, topper);
  return group;
}

/**
 * Island Mission Portal Arch (5 parts) with glowing star crystal.
 */
export function createPortalArch(
  palette: MaterialPalette,
  glowMat: THREE.MeshStandardMaterial
): { group: THREE.Group; crystal: THREE.Mesh } {
  const group = new THREE.Group();
  const colGeo = new THREE.BoxGeometry(0.7, 3.2, 0.7);
  const leftCol = new THREE.Mesh(colGeo, palette.stone);
  leftCol.position.set(-1.6, 1.6, 0);
  const rightCol = new THREE.Mesh(colGeo, palette.stone);
  rightCol.position.set(1.6, 1.6, 0);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.75, 0.9), palette.wood);
  lintel.position.set(0, 3.35, 0);

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.14, 8), glowMat);
  pad.position.set(0, 0.08, 0);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), glowMat);
  crystal.position.set(0, 2.15, 0);

  group.add(leftCol, rightCol, lintel, pad, crystal);
  return { group, crystal };
}

/**
 * Central Hub "Modo Infinito" 6-part monument with glowing crystal & crisp procedural sign.
 */
export function createInfinitePortalMonument(
  palette: MaterialPalette,
  maxAnisotropy = 1
): { group: THREE.Group; crystal: THREE.Mesh; ring: THREE.Mesh; dispose: () => void } {
  const group = new THREE.Group();

  const padMat = new THREE.MeshStandardMaterial({
    color: 0x8b5cf6,
    emissive: 0x6d28d9,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.3,
    roughness: 0.25,
    metalness: 0.35,
    flatShading: true,
  });

  const baseGeo = new THREE.CylinderGeometry(1.75, 2.0, 0.2, 8);
  const base = new THREE.Mesh(baseGeo, palette.stone);
  base.position.y = 0.1;

  const padGeo = new THREE.CylinderGeometry(1.35, 1.45, 0.12, 8);
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.24;

  const ringGeo = new THREE.TorusGeometry(1.28, 0.12, 6, 16);
  const ring = new THREE.Mesh(ringGeo, trimMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.32;

  const crystalGeo = new THREE.OctahedronGeometry(0.68, 0);
  const crystal = new THREE.Mesh(crystalGeo, trimMat);
  crystal.position.y = 1.65;

  // Procedural CanvasTexture sign: "♾️ Modo Infinito"
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath();
    ctx.roundRect(6, 6, 500, 132, 28);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#facc15';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♾️ Modo Infinito', 256, 74);
  }
  const signTex = new THREE.CanvasTexture(canvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = maxAnisotropy;

  const signGeo = new THREE.PlaneGeometry(3.2, 0.9);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide });
  const signFront = new THREE.Mesh(signGeo, signMat);
  signFront.position.set(0, 3.05, 0.03);
  const signBack = new THREE.Mesh(signGeo, signMat);
  signBack.position.set(0, 3.05, -0.03);
  signBack.rotation.y = Math.PI;

  group.add(base, pad, ring, crystal, signFront, signBack);

  return {
    group,
    crystal,
    ring,
    dispose() {
      baseGeo.dispose();
      padGeo.dispose();
      ringGeo.dispose();
      crystalGeo.dispose();
      signGeo.dispose();
      signTex.dispose();
      signMat.dispose();
      padMat.dispose();
      trimMat.dispose();
    },
  };
}
