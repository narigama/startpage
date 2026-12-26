export const BACKGROUND_IDS = [
  "silk",
  "plasma",
  "topo",
  "aurora",
  "beams",
  "flow",
  "eclipse",
  "marble",
  "ridges",
  "ridgelines",
] as const;

export type BackgroundId = (typeof BACKGROUND_IDS)[number];

export interface BackgroundPreset {
  readonly id: BackgroundId;
  readonly label: string;
  readonly field: string;
  readonly speed: number;
  readonly stillTime: number;
}

// Overlapping noise-warped sine waves adapted from dithercn's official plasma field.
const PLASMA_FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float plAspect = res.x / max(res.y, 1.0);
  vec2 plP = vec2((uv.x - 0.5) * plAspect, uv.y - 0.5) * 4.2;

  vec2 plWarp = vec2(
    fbm(plP * 0.35 + vec2(t * 0.05, 0.0)),
    fbm(plP * 0.35 + vec2(3.7, 1.9) - vec2(0.0, t * 0.04))
  ) - 0.5;
  plP += plWarp * 3.0 * 0.3;

  float plVal = sin(plP.x * 0.9 + t * 0.31);
  plVal += sin(plP.y * 1.1 - t * 0.23);
  plVal += sin((plP.x * 0.6 + plP.y * 0.8) * 1.2 + t * 0.17);
  vec2 plOrbit = vec2(sin(t * 0.13) * 1.6, cos(t * 0.11) * 1.2);
  vec2 plOrbitDiff = plP - plOrbit;
  plVal += sin(sqrt(dot(plOrbitDiff, plOrbitDiff)) * 1.4 - t * 0.29);

  float plTone = 0.5 + 0.5 * sin(plVal * 0.785398 * 1.5);
  plTone = pow(smoothstep(0.05, 1.0, plTone), 1.7);

  vec2 plPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float plPocket = smoothstep(0.60, 1.30, sqrt(dot(plPocketDiff, plPocketDiff)));
  plTone *= mix(0.08, 1.0, plPocket);

  return clamp(plTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

const SILK_FIELD = `
float slHeight(vec2 slPos, float t) {
  float slBend = 0.55 * sin(slPos.x * 0.9 + t * 0.09)
    + 0.30 * sin(slPos.x * 1.7 - slPos.y * 0.4 + t * 0.06 + 1.3)
    + 0.35 * snoise(slPos * 0.35 + vec2(t * 0.015, 0.0));
  float slAcross = (slPos.y + slBend) * 5.5 * 0.9;
  slAcross += 0.60 * sin(slAcross * 0.5 + slPos.x * 0.3 + t * 0.04);
  return sin(slAcross + 0.40 * sin(slPos.x * 0.7 - t * 0.05));
}

float field(vec2 uv, vec2 res, float t) {
  float slAspect = res.x / max(res.y, 1.0);
  vec2 slCenter = vec2((uv.x - 0.5) * slAspect, uv.y - 0.5) * 3.2;
  float slAngle = radians(110.0 - 90.0);
  vec2 slPos = mat2(cos(slAngle), sin(slAngle), -sin(slAngle), cos(slAngle)) * slCenter;

  float slEps = 3.2 / max(res.y, 1.0);
  float slH = slHeight(slPos, t);
  float slHx = slHeight(slPos + vec2(slEps, 0.0), t);
  float slHy = slHeight(slPos + vec2(0.0, slEps), t);
  vec2 slGrad = vec2(slHx - slH, slHy - slH) / slEps / 5.5;
  vec3 slNormal = normalize(vec3(-slGrad * 1.4, 1.0));

  vec3 slLight = normalize(vec3(-0.45, 0.65, 0.60));
  float slDiffuse = 0.5 + 0.5 * dot(slNormal, slLight);
  vec3 slHalf = normalize(slLight + vec3(0.0, 0.0, 1.0));
  float slShine = pow(max(dot(slNormal, slHalf), 0.0), mix(6.0, 48.0, 0.62));

  float slPool = smoothstep(-0.6, 0.9, snoise(slCenter * 0.3 + vec2(t * 0.012, 0.4)) * 0.6 + 0.3 * slCenter.y);
  float slTone = pow(smoothstep(0.25, 1.0, slDiffuse), 2.0) * 0.72 + slShine * mix(0.45, 0.85, 0.62);
  slTone = clamp(slTone * mix(0.55, 1.0, slPool), 0.0, 1.0);

  vec2 slPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float slPocket = smoothstep(0.60, 1.30, sqrt(dot(slPocketDiff, slPocketDiff)));
  slTone *= mix(0.07, 1.0, slPocket);

  return clamp(slTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

const TOPO_FIELD = `
float tpHeight(vec2 tpP) {
  return 0.5 + 0.34 * snoise(tpP * 0.95) + 0.16 * snoise(tpP * 2.15 + vec2(4.2, -1.7));
}

float field(vec2 uv, vec2 res, float t) {
  float tpAspect = res.x / max(res.y, 1.0);
  float tpScale = 1.65;
  vec2 tpP = vec2(uv.x * tpAspect, uv.y) * tpScale + vec2(t * 0.014, t * 0.006);
  float tpStep = tpScale / max(res.y, 1.0);

  float tpH = tpHeight(tpP);
  float tpHx = tpHeight(tpP + vec2(tpStep, 0.0));
  float tpHy = tpHeight(tpP + vec2(0.0, tpStep));

  float tpCount = 10.0;
  float tpOffset = abs(fract(tpH * tpCount + 0.5) - 0.5);
  float tpSlope = max(sqrt(pow(tpHx - tpH, 2.0) + pow(tpHy - tpH, 2.0)) * tpCount, 0.0001);
  float tpLine = 1.0 - smoothstep(0.4, 1.7, tpOffset / tpSlope);
  tpLine *= 1.0 - smoothstep(0.05, 0.11, tpOffset);

  float tpWash = smoothstep(0.18, 0.92, tpH) * 0.34;
  float tpTone = clamp(tpWash + tpLine * 0.72, 0.0, 1.0);

  vec2 tpPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float tpPocket = smoothstep(0.60, 1.30, sqrt(dot(tpPocketDiff, tpPocketDiff)));
  tpTone *= mix(0.07, 1.0, tpPocket);

  return clamp(tpTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

// Multi-curtain striated aurora adapted from dithercn's official aurora field.
const AURORA_FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float auAspect = res.x / max(res.y, 1.0);
  vec2 auPos = vec2((uv.x - 0.5) * auAspect, uv.y);

  float auX = auPos.x * 1.0 + t * 0.35 * 0.04;
  float auDecayBase = mix(15.0, 2.2, 0.52);
  float auLight = 0.0;

  for (int i = 0; i < 3; i++) {
    float auFi = float(i);
    float auDepth = auFi / 2.0;
    float auEdge = 0.36 + auFi * 0.12
      + 1.0 * 0.11 * snoise(vec2(auX * 0.55 + auFi * 3.1, t * 0.035 + auFi * 1.7))
      + 0.6 * 0.05 * snoise(vec2(auX * 2.1 - auFi * 1.3, t * 0.07 + auFi));
    float auAbove = auPos.y - auEdge;
    float auCurtain = auAbove > 0.0
      ? exp(-auAbove * auDecayBase * (1.0 + auFi * 0.4))
      : exp(auAbove * 48.0);
    float auBend = snoise(vec2(auX * 0.8, t * 0.03 + auFi)) * (0.25 + 0.35 * 1.0);
    float auRx = (auX + auBend) * 9.0;
    float auRays = mix(0.2, 1.0, smoothstep(0.25, 0.75, fbm(vec2(auRx + auFi * 9.0, t * 0.045 + auFi))));
    auRays *= 0.75 + 0.25 * snoise(vec2(auRx * 3.2, auFi * 4.0 + t * 0.02));
    float auPatch = mix(0.3, 1.0, smoothstep(0.25, 0.7, fbm(vec2(auX * 0.45 + auFi * 5.0, t * 0.02 + auFi * 2.0))));
    float auRim = exp(-abs(auAbove) * 34.0) * 0.9;
    float auHaze = auAbove > 0.0 ? exp(-auAbove * 5.0) * 0.09 : exp(auAbove * 14.0) * 0.05;
    auLight += (auCurtain * auRays + auRim * (0.5 + 0.5 * auRays) + auHaze) * auPatch * mix(1.0, 0.5, auDepth);
  }

  float auRipple = 0.5 + 0.5 * sin(t * 0.8 + auPos.x * 4.0 + 2.0 * snoise(vec2(auPos.x * 2.5, t * 0.15)));
  float auTone = (1.0 - exp(-auLight * 1.25)) * 0.95 * (1.0 - 0.2 * 0.45 * auRipple);

  vec2 auPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float auPocket = smoothstep(0.60, 1.30, sqrt(dot(auPocketDiff, auPocketDiff)));
  auTone *= mix(0.10, 1.0, auPocket);

  return clamp(auTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

// Sweeping god rays adapted from dithercn's official beams field.
const BEAMS_FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float bmAspect = res.x / max(res.y, 1.0);
  vec2 bmPos = vec2(uv.x * bmAspect, uv.y);
  vec2 bmOrigin = vec2(0.18 * bmAspect, 1.12);
  vec2 bmDelta = bmPos - bmOrigin;
  float bmDist = sqrt(dot(bmDelta, bmDelta));

  vec2 bmHalfBox = vec2(bmAspect, 1.0) * 0.5;
  vec2 bmOutside = max(abs(bmOrigin - bmHalfBox) - bmHalfBox, 0.0);
  float bmEntry = sqrt(dot(bmOutside, bmOutside));
  float bmTravelled = max(bmDist - bmEntry, 0.0);

  float bmSway = radians(6.0) * sin(t * 0.11);
  float bmAxis = radians(160.0) + bmSway;
  float bmAngle = atan(bmDelta.x, bmDelta.y) - bmAxis;
  bmAngle = mod(bmAngle + 3.14159265, 6.28318531) - 3.14159265;

  float bmHalfWidth = radians(84.0) * 0.5;
  float bmCone = sqrt(smoothstep(bmHalfWidth, 0.0, abs(bmAngle)));

  float bmK = 9.0 / max(bmHalfWidth, 0.02);
  float bmR1 = 0.5 + 0.5 * snoise(vec2(bmAngle * bmK * 0.5, t * 0.05));
  float bmR2 = 0.5 + 0.5 * snoise(vec2(bmAngle * bmK * 1.4 + 7.0, t * 0.08 + 3.0));
  float bmRays = 0.12 + 1.1 * pow(bmR1, 2.0) + 0.25 * pow(bmR2, 3.0);
  float bmDust = 0.88 + 0.12 * fbm(vec2(bmAngle * bmK * 0.3, bmTravelled * 3.0 - t * 0.06));

  float bmReach = sqrt(bmAspect * bmAspect + 1.0) * 1.15;
  float bmFall = exp(-bmTravelled / bmReach * 2.4);
  float bmCore = exp(-bmTravelled * 8.0) * 0.35;
  float bmTone = clamp(bmCone * (bmRays * bmDust * bmFall * 1.3 + bmCore), 0.0, 1.0);

  vec2 bmPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float bmPocket = smoothstep(0.60, 1.30, sqrt(dot(bmPocketDiff, bmPocketDiff)));
  bmTone *= mix(0.12, 1.0, bmPocket);

  return clamp(bmTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

// Wind streamlines with travelling streaks adapted from dithercn's official flow-field.
const FLOW_FIELD = `
float flStream(vec2 flPos, vec2 flDir, float t) {
  vec2 flQ = flPos - flDir * t * 0.05 + vec2(3.7, 1.9);
  flQ += 0.45 * vec2(
    snoise(flQ * 0.3 + vec2(0.0, t * 0.02)),
    snoise(flQ * 0.3 + vec2(t * 0.017, 6.1))
  );
  float flSwirl = 0.78 * snoise(flQ * 0.5) + 0.22 * snoise(flQ * 1.1 + vec2(5.2, -2.4));
  return flDir.x * flPos.y - flDir.y * flPos.x + flSwirl * 0.32;
}

float flLine(float flOffset, float flPerCell, float flWidth) {
  float flD = flOffset / flPerCell;
  return 1.0 - smoothstep(flWidth * 0.5 - 0.5, flWidth * 0.5 + 0.5, flD);
}

float field(vec2 uv, vec2 res, float t) {
  // Scaled for 1px dither cells so 1280x800 matches dithercn's lush swirl density.
  float flUnit = 0.0038;
  vec2 flPos = (uv - 0.5) * res * flUnit;

  float flAngle = radians(70.0) + 0.12 * sin(t * 0.031) + 0.05 * sin(t * 0.019 + 1.7);
  vec2 flDir = vec2(cos(flAngle), sin(flAngle));

  float flS = flStream(flPos, flDir, t);
  float flSx = flStream(flPos + vec2(flUnit, 0.0), flDir, t);
  float flSy = flStream(flPos + vec2(0.0, flUnit), flDir, t);
  vec2 flGrad = vec2(flSx - flS, flSy - flS) / flUnit;

  vec2 flWind = vec2(flGrad.y, -flGrad.x);
  float flWindSpeed = sqrt(dot(flWind, flWind));
  float flFacing = dot(flWind / max(flWindSpeed, 0.0001), flDir);

  float flCount = 9.0;
  float flVal = flS * flCount;
  float flId = floor(flVal + 0.5);
  float flOffset = abs(flVal - flId);
  float flPerCell = max(flWindSpeed, 0.5) * flCount * flUnit;

  float flSeedA = hash21(vec2(flId, 3.7));
  float flSeedB = hash21(vec2(flId, 9.1));
  float flPhase = dot(flPos, flDir) * 1.4 - t * 0.24 * mix(0.75, 1.3, flSeedA) + flSeedB * 7.0;
  float flPresent = step(0.25, hash21(vec2(flId, floor(flPhase))));
  float flX = fract(flPhase);
  float flTail = pow(smoothstep(0.45, 1.0, flX), 1.25);

  float flHeadWidth = mix(1.6, 3.8, flTail);
  float flDash = flLine(flOffset, flPerCell, flHeadWidth) * flTail * flPresent;
  flDash *= smoothstep(0.05, 0.4, abs(flFacing));
  flDash *= mix(0.55, 1.0, smoothstep(0.4, 1.3, flWindSpeed)) * mix(0.8, 1.0, flSeedB);

  float flBase = flLine(flOffset, flPerCell, 1.6) * 0.28;
  float flGuard = 1.0 - smoothstep(0.16, 0.26, flOffset);
  float flTone = max(flDash, flBase) * flGuard;

  vec2 flPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float flPocket = smoothstep(0.60, 1.30, sqrt(dot(flPocketDiff, flPocketDiff)));
  flTone *= mix(0.10, 1.0, flPocket);

  return clamp(flTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

// Dark central disc with glowing crescent rim and breathing corona adapted from dithercn's eclipse.
const ECLIPSE_FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float ecAspect = res.x / max(res.y, 1.0);
  vec2 ecPos = vec2(uv.x * ecAspect, uv.y);
  vec2 ecCenter = vec2(0.5 * ecAspect, 0.50);
  vec2 ecDelta = ecPos - ecCenter;
  float ecRadius = sqrt(dot(ecDelta, ecDelta));
  float ecSize = 0.34;
  float ecEdge = ecRadius - ecSize;
  if (ecEdge < 0.0) {
    return 0.0;
  }

  vec2 ecAround = ecDelta / max(ecRadius, 0.0001);
  float ecAngle = atan(ecDelta.x, ecDelta.y);
  float ecFacing = 0.5 + 0.5 * cos(ecAngle - radians(315.0));

  float ecBreathe = 1.0 + 0.5 * 0.12 * sin(t * 0.6);
  float ecReach = ecSize * (0.1 + 0.5 * 0.42) * ecBreathe;

  float ecStreak = fbm(ecAround * 2.2 + vec2(t * 0.02, -t * 0.015));
  float ecHalo = exp(-ecEdge / ecReach) * (1.0 - smoothstep(ecReach, ecReach * 3.2, ecEdge)) * (0.7 + 0.6 * ecStreak);
  float ecRim = exp(-ecEdge / (ecSize * 0.032));
  float ecGlow = ecHalo * (0.3 + 0.6 * ecFacing) + ecRim * (0.3 + pow(ecFacing, 1.5));

  return clamp(clamp(ecGlow * ecBreathe, 0.0, 1.0) * hzMaxTone, 0.0, hzMaxTone);
}
`;

// Domain-warped flowing marble veins adapted from dithercn's noise-field (marble variant).
const MARBLE_FIELD = `
float mbFbm(vec2 mbP) {
  float mbSum = 0.0;
  float mbAmp = 0.5;
  float mbNorm = 0.0;
  mat2 mbRot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    mbSum += mbAmp * snoise(mbP);
    mbNorm += mbAmp;
    mbP = mbRot * mbP * 2.02 + vec2(11.3, 4.7);
    mbAmp *= 0.5;
  }
  return clamp(0.5 + 0.5 * mbSum / mbNorm, 0.0, 1.0);
}

float field(vec2 uv, vec2 res, float t) {
  float mbAspect = res.x / max(res.y, 1.0);
  vec2 mbP = vec2(uv.x * mbAspect, uv.y) * 2.0;
  vec2 mbDrift = vec2(cos(0.45), sin(0.45)) * t * 0.03;
  vec2 mbQ = vec2(
    mbFbm(mbP + vec2(0.0, t * 0.02) - mbDrift),
    mbFbm(mbP + vec2(5.2, 1.3) - vec2(t * 0.015, 0.0) - mbDrift * 0.8)
  );
  vec2 mbW = mbP + 1.15 * mbQ - mbDrift * 0.6;
  float mbWave = sin(dot(mbW, vec2(0.35, 1.0)) * 3.2 * 2.4 + mbFbm(mbW * 0.7) * 2.5);
  float mbTone = pow(0.5 + 0.5 * mbWave, 1.6);
  mbTone = clamp((mbTone - 0.5) * 1.35 + 0.5, 0.0, 1.0);
  mbTone = mbTone * mbTone * (3.0 - 2.0 * mbTone);

  vec2 mbPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float mbPocket = smoothstep(0.60, 1.30, sqrt(dot(mbPocketDiff, mbPocketDiff)));
  mbTone *= mix(0.08, 1.0, mbPocket);

  return clamp(mbTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

// Domain-warped luminous ridge folds adapted from dithercn's noise-field (ridges variant).
const RIDGES_FIELD = `
float rgFbm(vec2 rgP) {
  float rgSum = 0.0;
  float rgAmp = 0.5;
  float rgNorm = 0.0;
  mat2 rgRot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    rgSum += rgAmp * snoise(rgP);
    rgNorm += rgAmp;
    rgP = rgRot * rgP * 2.02 + vec2(11.3, 4.7);
    rgAmp *= 0.5;
  }
  return clamp(0.5 + 0.5 * rgSum / rgNorm, 0.0, 1.0);
}

float rgRidges(vec2 rgP) {
  float rgSum = 0.0;
  float rgAmp = 0.5;
  float rgNorm = 0.0;
  mat2 rgRot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    float rgR = 1.0 - abs(snoise(rgP));
    rgSum += rgAmp * rgR * rgR;
    rgNorm += rgAmp;
    rgP = rgRot * rgP * 2.02 + vec2(11.3, 4.7);
    rgAmp *= 0.5;
  }
  return rgSum / rgNorm;
}

float field(vec2 uv, vec2 res, float t) {
  float rgAspect = res.x / max(res.y, 1.0);
  vec2 rgP = vec2(uv.x * rgAspect, uv.y) * 1.85;
  vec2 rgDrift = vec2(0.8, 0.55) * t * 0.025;
  vec2 rgQ = vec2(
    rgFbm(rgP + vec2(0.0, t * 0.02) - rgDrift),
    rgFbm(rgP + vec2(5.2, 1.3) - vec2(t * 0.015, 0.0) - rgDrift * 0.8)
  );
  vec2 rgW = rgP + 0.9 * rgQ - rgDrift * 0.6;
  float rgTone = pow(rgRidges(rgW), 1.45);
  rgTone = clamp((rgTone - 0.5) * 1.45 + 0.5, 0.0, 1.0);
  rgTone = rgTone * rgTone * (3.0 - 2.0 * rgTone);

  vec2 rgPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float rgPocket = smoothstep(0.60, 1.30, sqrt(dot(rgPocketDiff, rgPocketDiff)));
  rgTone *= mix(0.08, 1.0, rgPocket);

  return clamp(rgTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

// Stacked pulsar ridge lines adapted from dithercn's ridgelines (28-line bound for 1px speed).
const RIDGELINES_FIELD = `
float rlHeight(float rlX, float rlFi, float t, float rlFreq) {
  float rlCentred = (rlX - 0.5) / 0.58;
  float rlEnvelope = exp(-rlCentred * rlCentred * 5.5);
  float rlN1 = snoise(vec2(rlX * 7.0 * rlFreq + rlFi * 0.37, rlFi * 0.61 + t * 0.05));
  float rlN2 = snoise(vec2(rlX * 17.0 * rlFreq - rlFi * 0.53, rlFi * 1.3 - t * 0.07));
  float rlPeaks = max(rlN1 * 0.8 + rlN2 * 0.25 + 0.1, 0.0);
  float rlRipple = 0.1 * snoise(vec2(rlX * 36.0 * rlFreq, rlFi * 2.1 + t * 0.03));
  return rlEnvelope * (rlPeaks * rlPeaks * 4.2 + rlRipple + 0.25) * 1.05;
}

float field(vec2 uv, vec2 res, float t) {
  float rlCellX = 1.0 / max(res.x, 1.0);
  float rlTop = 0.88;
  float rlBottom = 0.08;
  float rlCount = 28.0;
  float rlSpacing = (rlTop - rlBottom) / (rlCount - 1.0);
  float rlFreq = clamp(res.x / max(res.y, 1.0) / 1.3, 0.45, 1.4);
  float rlTone = 0.0;
  float rlReach = 6.3 * 1.05 * rlSpacing + rlCellX * res.x / max(res.y, 1.0);

  for (int i = 0; i < 28; i++) {
    float rlFi = float(i);
    float rlBase = rlTop - rlFi * rlSpacing;
    if (uv.y > rlBase + rlReach) continue;
    if (rlBase - uv.y > 6.0 * rlSpacing) {
      rlTone = 0.0;
      continue;
    }
    float rlH = rlHeight(uv.x, rlFi, t, rlFreq);
    float rlY = rlBase + rlH * rlSpacing;
    float rlUnder = (rlY - uv.y) / rlSpacing;
    float rlShade = 0.30 * smoothstep(0.6, 3.0, rlH) * exp(-rlUnder * 0.7);
    if (rlUnder > 1.0) {
      rlTone = rlShade;
      continue;
    }
    float rlYNext = rlBase + rlHeight(uv.x + rlCellX, rlFi, t, rlFreq) * rlSpacing;
    float rlSlope = (rlYNext - rlY) * res.y;
    float rlDist = abs(uv.y - rlY) * res.y / sqrt(1.0 + rlSlope * rlSlope);
    if (uv.y < rlY) {
      rlTone = rlShade;
    }
    rlTone = max(rlTone, 1.0 - smoothstep(0.6, 1.4, rlDist));
  }

  vec2 rlPocketDiff = vec2((uv.x - 0.5) / 0.36, (uv.y - 0.50) / 0.24);
  float rlPocket = smoothstep(0.60, 1.30, sqrt(dot(rlPocketDiff, rlPocketDiff)));
  rlTone *= mix(0.06, 1.0, rlPocket);

  return clamp(rlTone * hzMaxTone, 0.0, hzMaxTone);
}
`;

export const BACKGROUND_PRESETS: readonly BackgroundPreset[] = [
  { id: "silk", label: "Silk", field: SILK_FIELD, speed: 1, stillTime: 7 },
  { id: "plasma", label: "Plasma", field: PLASMA_FIELD, speed: 0.75, stillTime: 9 },
  { id: "topo", label: "Topography", field: TOPO_FIELD, speed: 0.55, stillTime: 8 },
  { id: "aurora", label: "Aurora", field: AURORA_FIELD, speed: 0.75, stillTime: 6 },
  { id: "beams", label: "Beams", field: BEAMS_FIELD, speed: 0.7, stillTime: 4 },
  { id: "flow", label: "Flow", field: FLOW_FIELD, speed: 0.85, stillTime: 6 },
  { id: "eclipse", label: "Eclipse", field: ECLIPSE_FIELD, speed: 0.7, stillTime: 5 },
  { id: "marble", label: "Marble", field: MARBLE_FIELD, speed: 0.55, stillTime: 6 },
  { id: "ridges", label: "Ridges", field: RIDGES_FIELD, speed: 0.55, stillTime: 6 },
  { id: "ridgelines", label: "Ridgelines", field: RIDGELINES_FIELD, speed: 0.65, stillTime: 8 },
];

const PRESET_BY_ID = new Map<BackgroundId, BackgroundPreset>(
  BACKGROUND_PRESETS.map((preset) => [preset.id, preset]),
);

export function getBackgroundPreset(id: BackgroundId): BackgroundPreset {
  return PRESET_BY_ID.get(id) ?? BACKGROUND_PRESETS[0];
}

export function nextBackgroundId(current: BackgroundId): BackgroundId {
  const idx = BACKGROUND_IDS.indexOf(current);
  return BACKGROUND_IDS[(idx + 1) % BACKGROUND_IDS.length];
}
