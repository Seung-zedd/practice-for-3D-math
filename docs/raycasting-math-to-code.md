# Raycasting — Mathematical Foundations

> **관련 학습:** MML §2.8 Affine Spaces · §3.2 Inner Products · §3.3 Lengths and Distances · §3.4 Angles and Orthogonality · MVP의 Screen/NDC 좌표 변환(MML 외부 보충).
>
> **상태:** Phase 1 — Mesh Picking 구현 및 로컬 Runtime Validation 완료 (2026-12-12, Section 6 기록 완료). **Phase 2 Slice 1 — Surface Normal 시각화 및 입사각(§3.4) 로컬 Runtime Validation 완료 (2026-12-14, Section 8.4 기록 완료).** **다음 학습 시작점(2026-12-16): Section 8.3의 분자·분모 기하학적 의미 학습 완료, 부호 및 0 여부에 따른 Case Analysis** 후 회전·비균등 스케일 법선 검증과 독립 코드 비교로 진행한다.

## 1. Learning Objective

**구현 목표:** Canvas 마우스 클릭에서 3D Ray를 구성하고, Ray가 만나는 가장 가까운 Mesh를 선택하며, Ray·교점·Surface Normal 벡터와 입사각을 화면/Console에 표시한다.

**수학적 목표**
- 이전 MVP의 **NDC → Screen Coordinates** 변환을 역으로 활용하여, 클릭 위치의 **Screen → NDC** 좌표를 계산한다.
- MML §2.8의 Affine Line을 한 방향으로 제한해 Ray를 이해한다.
- §3.3의 거리 개념으로 `p_hit = o + t_hit d`가 성립하는지 수치로 검증한다.
- World Space, Camera/View Space, Local Space(Object Space), NDC의 역할을 구분한다.
- §3.4의 직교성과 내적을 이용해 Local Surface Normal을 Normal Matrix로 World Space에 정렬하고 입사각을 계산한다.
- §2.8 Hyperplane과 §3.2 내적으로 Ray–Plane Intersection 파라미터 `t_hit`을 닫힌 형태로 유도한다.

**현재 범위:** Phase 1 완료 + Phase 2 Slice 1(Surface Normal 시각화 및 입사각 검증) 완료. 회전·비균등 스케일 변환 시 법선 분리 관찰 및 Ray–Plane Intersection 독립 코드 비교는 후속 슬라이스다.

## 2. Mathematical Definition

### 2.1 Screen → NDC: MVP Viewport Mapping의 역변환

화면의 좌상단을 원점, 아래쪽을 +Y로 두면 이전 MVP의 식은 다음과 같다.

```math
x_{\mathrm{screen}}=\frac W2(x_{\mathrm{NDC}}+1),\qquad
y_{\mathrm{screen}}=\frac H2(1-y_{\mathrm{NDC}})
```

이번에는 클릭 위치 `(u, v)`로부터 NDC를 계산한다.

```math
\boxed{x_{\mathrm{NDC}}=\frac{2u}{W}-1,\qquad
y_{\mathrm{NDC}}=1-\frac{2v}{H}}
```

- `u = event.clientX - rect.left`, `v = event.clientY - rect.top`: Canvas 기준 CSS 픽셀
- `W = rect.width`, `H = rect.height`: Canvas의 화면상 크기
- Canvas 중앙 `(W/2, H/2)` → NDC `(0, 0)`

이 2D 좌표 변환 자체는 Affine Mapping이다. 그러나 Perspective Ray 생성 전체가 Affine Mapping이라는 뜻은 아니다.

### 2.2 Affine Line → Ray

MML §2.8에서 `U = span(d)`를 Direction Space로 하는 Affine Line은

```math
L=\{\mathbf o+t\mathbf d\mid t\in\mathbb R\},\qquad\mathbf d\ne\mathbf 0
```

이고, Raycasting에서는 전방으로만 진행하므로

```math
\boxed{\mathbf r(t)=\mathbf o+t\mathbf d,\quad t\ge0}
```

로 제한한다. **Ray는 Affine Line의 일부지만 일반적으로 Affine Subspace는 아니다.**

- `o` = World-space 카메라 위치 (Ray Origin)
- `d` = World-space 단위 방향벡터, `||d|| = 1`
- `t` = `d`가 단위벡터일 때 Origin부터 이동한 실제 거리

#### ❓ Q&A — Affine Line의 방향벡터 `d`는 반드시 단위벡터인가?

아니다. MML §2.8의 Affine Line에서 방향벡터는 **0이 아니기만 하면 된다**. 즉, `d ≠ 0`이면 충분하다. Three.js의 `Raycaster.setFromCamera(pointer, camera)`는 PerspectiveCamera에 대해 **정규화된 방향벡터**를 사용한다.

**노름(Norm)**은 벡터의 크기 `||d||`이고, **정규화(Normalization)**는 0이 아닌 벡터를 자기 노름으로 나누어 단위벡터를 만드는 연산이다.

```math
\hat{\mathbf d}=\frac{\mathbf d}{\|\mathbf d\|},
\qquad \|\hat{\mathbf d}\|=1
```

#### ❓ Q&A — Three.js에서는 왜 단위 방향벡터를 사용할까?

**Ray의 매개변수 `t`를 실제 거리(Distance)로 해석할 수 있기 때문이다.**

일반적인 Ray `r(t) = o + t d`에서 `t ≥ 0`이면 실제 이동 거리는 `t ||d||`이다.

```math
\|\mathbf r(t)-\mathbf o\|=t\|\mathbf d\|
\quad\Longrightarrow\quad
\|\mathbf r(t)-\mathbf o\|=t
\quad\text{if}\quad\|\mathbf d\|=1
```

따라서 현재 실습에서는 Three.js가 반환하는 `hit.distance`를 `t_hit`로 사용하고, `ray.at(hit.distance, new THREE.Vector3())`로 교점을 재구성할 수 있다.

예를 들어 `d = (3, 4, 0)`이면 `||d|| = 5`이므로 `t = 2`에서 이동 거리는 10이다. 이를 정규화해 `d̂ = (3/5, 4/5, 0)`로 바꾸면 **같은 점까지** `t = 10`만큼 이동하고 실제 거리도 10이다.

**Engineering Insight:** 정규화는 Ray의 진행 방향을 바꾸지 않고 **`t`의 거리 해석만 단순하게 만든다.** 이것은 Affine Line 자체의 필수 조건이 아니라, Raycaster에서 사용하는 표현 방식이다.

**좌표계 전제:** View Space에서 카메라의 위치는 원점 `(0, 0, 0)`이다. 이 실습의 `raycaster.ray.origin`은 World Space로 표현된다.

### 2.3 Intersection과 Distance

Mesh 표면과 처음 교차한 점이 `p_hit`라면

```math
\boxed{\mathbf p_{\mathrm{hit}}=\mathbf o+t_{\mathrm{hit}}\mathbf d,\qquad t_{\mathrm{hit}}\ge0}
```

이고, `||d|| = 1`이라면

```math
t_{\mathrm{hit}}=\|\mathbf p_{\mathrm{hit}}-\mathbf o\|
```

이다. 따라서 재구성 오차는

```math
\boxed{\varepsilon=\|(\mathbf o+t_{\mathrm{hit}}\mathbf d)-\mathbf p_{\mathrm{hit}}\|\approx0}
```

으로 계산할 수 있다.

**주의:** `hit.distance`는 Ray를 따라 측정한 거리다. MVP의 카메라 깊이 `depth = -z_view`(전방축 기준)와는 일반적으로 다르다.

또한 MML §3.8의 **Orthogonal Projection**과 카메라의 **Perspective Projection**은 서로 다른 연산이다. 현재 Ray–Mesh Intersection은 정사영 공식을 적용한 것이 아니다.

## 3. Mathematical Dependency DAG

~~~text
Mouse Click (u,v)
    │
    └── MVP: Inverse Viewport Mapping (MML 외부)
          └── NDC (x,y)
                │
                └── PerspectiveCamera + Camera World Transform
                      └── THREE.Raycaster.setFromCamera()
                            │
                            ├── Vector Operations (MML Chapter 2)
                            │     └── Origin + scalar × Direction
                            │
                            ├── Affine Geometry (MML §2.8)
                            │     ├── Affine Line → Ray (t ≥ 0)
                            │     └── Hyperplane ⟨x - p_0, n̂⟩ = 0 → Ray–Plane Intersection
                            │
                            ├── Lengths and Distances (MML §3.3)
                            │     └── ||direction|| = 1 → p_hit = o + t_hit d
                            │
                            └── Inner Product & Orthogonality (MML §3.2, §3.4)
                                  ├── Surface Normal: n = e_1 × e_2, Normal Matrix (M^{-1})^T
                                  └── Incident Angle: θ = arccos(-⟨d̂, n̂_world⟩)
~~~

**호출한 Mathematical Dependencies**

1. **MVP:** 클릭 위치를 NDC로 바꿀 때 기존 Screen Mapping을 역으로 사용한다.
2. **Vector Operations + §2.8:** 시작점과 방향벡터로 Ray를 기술하고, 평면의 방정식과 연립해 `t_hit`을 유도한다.
3. **§3.3:** 방향벡터가 정규화되어 있으므로 `t_hit`를 거리로 해석하고 오차를 측정한다.
4. **§3.2 + §3.4:** 표면 접선 벡터와 직교하는 Surface Normal을 외적과 Normal Matrix로 구하고, 내적의 `[0, π]` 각도 유일성을 활용해 입사각을 계산한다.

**호출하지 않은 것:** §3.8 정사영 공식은 이번 Ray 생성이나 교점 판정의 수학적 전제가 아니다.

## 4. Mathematics → Three.js Mapping

| Mathematical Concept | Three.js Implementation | 관찰 대상 |
|---|---|---|
| Canvas-local 클릭점 `(u, v)` | `event.clientX/Y`, `getBoundingClientRect()` | 클릭 위치 |
| Inverse Viewport Mapping | `pointer.x`, `pointer.y` | NDC |
| Camera Projection / Pose | `THREE.PerspectiveCamera`, `OrbitControls` | Ray 방향과 원점 |
| Ray `o + td` | `raycaster.setFromCamera(pointer, camera)` | `ray.origin`, `ray.direction` |
| Ray–Mesh Intersection | `raycaster.intersectObjects(targets, false)` | 거리순 교점 배열 |
| Closest Hit `p_hit` | `intersects[0]`, `hit.point` | 표면 교점 |
| Distance `t_hit` | `hit.distance` | Ray Origin부터의 거리 |
| Reconstruct `o + t_hit d` | `ray.at(hit.distance, new THREE.Vector3())` | `Reconstruction error` |
| Local Surface Normal | `hit.face.normal` | 메쉬 로컬 좌표계 법선 |
| Normal Matrix `(M^{-1})^T` | `new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)` | 월드 좌표계 법선 변환 |
| Incident Angle `θ` | `Math.acos(clamp(-ray.direction.dot(worldNormal), -1, 1))` | 입사각(예각) 및 보각 관계 |
| Visual Observation | `THREE.Line`, `hitMarker`, `THREE.ArrowHelper`, Mesh 색상 변경 | Ray·교점·법선·선택 강조 |

**알고리즘 주의:** Ray–Mesh 교차 판정은 Three.js가 Geometry 종류에 맞는 내부 알고리즘으로 처리한다. 모든 Intersection이 내적 하나로 계산된다고 가정하지 않는다.

## 5. Implementation

**관련 소스:** [raycaster.js](../src/Analytic_Geometry/raycaster.js) · [main.js](../src/main.js) · [init.js](../src/init.js)

~~~sh
npm install
npm run dev
~~~

접속 주소: `http://localhost:5173/?exercise=raycaster` (Vite가 다른 포트를 지정하면 터미널에 표시된 포트 이용).

### 5.1 Input → NDC → World-space Ray

~~~js
const rect = renderer.domElement.getBoundingClientRect();
pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
raycaster.setFromCamera(pointer, camera);
~~~

Screen의 한 점에서 **유일한 3D 점**을 복원하는 게 아니라, 그 클릭 위치를 통과하는 **3D Ray**를 구성한다.

### 5.2 Ray → Nearest Intersection

~~~js
const intersects = raycaster.intersectObjects(targets, false);
const hit = intersects[0] ?? null;
~~~

대상 Mesh는 빨강 Box, 초록 Sphere, 파랑 Cone이다. 교점은 거리순으로 반환되며 첫 결과가 가장 가까운 Hit다. 없으면 `No intersection`을 출력한다.

### 5.3 Geometry Visualization

현재 코드는 클릭한 Ray를 노란 `THREE.Line`으로 시각화하고 Hit에 노란 마커, 표면 법선 방향으로 청록색(Cyan) `THREE.ArrowHelper`를 배치한다. 선택한 Mesh는 노란색으로 강조된다.

- Hit가 없으면 선을 12 World Units까지만 **그리지만**, 이는 실제 Raycast의 탐색 거리를 제한하지 않는다.
- `depthTest: false` 설정은 선·마커·법선 화살표를 눈에 잘 보이도록 하는 시각화 옵션이다.
- Ray 선과 법선 화살표는 **마지막 클릭 당시 World-space 상태의 스냅샷**이므로, Orbit 후 자동으로 이동하지 않으며 재클릭해야 바뀐다.
- 빨강/초록/파랑 `AxesHelper`는 X/Y/Z축이며, 특히 파란 Z축과 Ray는 서로 다르다.

### 5.4 Mathematical Reconstruction & Surface Normal

실제 소스에서 Hit가 존재할 때 수행하는 검증:

~~~js
const reconstructed = ray.at(hit.distance, new THREE.Vector3());
const localNormal = hit.face.normal.clone();
const normalMatrix = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
const worldNormal = localNormal.clone().applyMatrix3(normalMatrix).normalize();

const rawDot = THREE.MathUtils.clamp(ray.direction.dot(worldNormal), -1, 1);
const rawAngleDeg = THREE.MathUtils.radToDeg(Math.acos(rawDot));
const cosTheta = THREE.MathUtils.clamp(-ray.direction.dot(worldNormal), -1, 1);
const incidentAngleDeg = THREE.MathUtils.radToDeg(Math.acos(cosTheta));
~~~

## 6. Verification (Phase 1 — Mouse Picking & Ray Reconstruction)

### 6.1 예상 결과 (Expected Results — 이론적 예측)

1. **Screen → NDC 역변환 매핑:**
   - 캔버스 정중앙 클릭 시 `(0, 0)`, 좌상단 클릭 시 `(-1, +1)`, 우하단 클릭 시 `(+1, -1)`로 변환된다.
2. **Ray 원점(`o`)과 단위 방향 벡터(`d̂`) 분리:**
   - `ray.origin` (`o`)은 화면의 어느 픽셀을 클릭하든 현재 카메라의 World Space 좌표로 고정된다.
   - 클릭한 `(u, v) → NDC` 좌표는 광선의 방향 벡터 `d̂` (`ray.direction`)를 결정하며, 유클리드 노름 불변량을 항상 만족한다.

```math
\|\hat{\mathbf{d}}\|_2 = \sqrt{d_x^2 + d_y^2 + d_z^2} = 1
```

3. **교점 재구성 정합성 (Intersection Reconstruction):**
   - 정규화된 방향 벡터 덕분에 파라미터 `t_hit`이 실제 거리(`hit.distance`)와 일치하므로, `ray.at(hit.distance)`로 복원한 점과 `hit.point` 사이의 오차는 부동소수점 한계 범위 내에 수렴한다.

```math
\mathbf{p}_{\mathrm{reconstructed}} = \mathbf{o} + t_{\mathrm{hit}}\hat{\mathbf{d}}, \qquad
\varepsilon = \|(\mathbf{o} + t_{\mathrm{hit}}\hat{\mathbf{d}}) - \mathbf{p}_{\mathrm{hit}}\|_2 \approx 0
```

4. **시각화 및 동적 갱신 일관성:**
   - Hit 시 대상 메쉬가 노란색으로 하이라이트되고, 카메라 원점 `o`에서 교점 `p_hit`까지만 노란색 Ray 선분과 교점 마커가 그려진다.
   - 카메라를 Orbit 회전한 뒤 다시 클릭하면 갱신된 카메라 위치 `o`와 새 시선 방향 `d̂` 기준으로 Ray가 재계산된다.

---

### 6.2 실제 런타임 관찰 결과 (Actual Runtime Observations — 2026-12-12)

`npm run dev` 실행 후 `http://localhost:5173/?exercise=raycaster` 환경에서 브라우저 DevTools Console 및 3D Viewport를 통해 직접 측정·관찰한 결과입니다.

| 검증 항목 | 실제 관찰 및 측정 수치 | 판정 |
|---|---|---|
| **Ray 원점 (`o`)** | 초기 시점 클릭 시 `Vector3(3.01, 2.97, 5.01)` 부근 고정 확인. 카메라 Orbit 회전 후 `Vector3(-5.26, 3.16, -2.33)`으로 새 카메라 월드 좌표에 맞춰 정상 갱신됨 | PASS |
| **단위 벡터 노름 (`\|\|d̂\|\|_2`)** | Orbit 후 Sphere Hit 로그 기준 `d̂ = (0.8118, -0.4362, 0.3884)` 측정 → `sqrt(0.8118^2 + (-0.4362)^2 + 0.3884^2) ≈ 1.0000` | PASS |
| **교점 재구성 (`o + t_hit * d̂`)** | `hit.distance` (`t_hit = 6.0823`) 대입 시 `o + t_hit * d`가 `hit.point` `(-0.3183, 0.5050, 0.0369)`와 일치함 | PASS |
| **재구성 오차 (Reconstruction Error)** | 콘솔 실측값 `0` 및 `9.9301e-16` 확인 (IEEE 754 배정밀도 부동소수점 한계 오차 수준) | PASS |
| **Viewport 시각화 (Hit / Miss)** | 클릭 직후에는 시선축과 Ray가 겹쳐 점으로 보이나, Orbit 회전 시 카메라 원점 `o`에서 표면 교점 마커까지 정확히 멈추는 노란색 Ray 직선과 메쉬 하이라이트 확인. 빈 공간 클릭 시 `No intersection` 로그 출력 | PASS |
| **다중 오브젝트 깊이 정렬 (Depth Ordering)** | 카메라 시선축 상에 두 오브젝트를 겹치도록 배치한 뒤 가장 가까운 `intersects[0]`만 선택되는지 검증 | 미측정 (추후 검증 예정) |

## 7. Engineering Insights

**수학의 재사용:** MVP에서 3D → 2D 화면을 만들었다면, Raycasting은 그 화면 좌표를 다시 NDC로 바꾸고 카메라 Pose/Projection을 통해 3D **Ray**를 얻는다. NDC만으로 깊이 하나를 정할 수는 없다.

**Affine Geometry:** `L = o + span(d)`를 `t ≥ 0`으로 제한한 Ray가 3D 공간 선택의 기본 객체다. **§2.8 Affine Space → Ray → Intersection → Spatial Interaction**이라는 연결이 성립한다.

**Distance ≠ Depth:** 교점까지의 직선거리와 카메라 전방축 깊이를 혼동하지 않는다.

**Game / XR 활용:** 마우스 Picking은 게임의 명중 판정, XR 시선 및 컨트롤러 포인터 선택과 연결된다. 다만 **Hitbox는 충돌 영역**, **Intersection은 교차 결과**로 다른 개념이며, Mesh Picking이 모든 게임 충돌 시스템을 대체하지는 않는다.

**Limitations / Next Slice:** Ray는 마지막 클릭 당시의 스냅샷이다. Perspective Projection은 §3.8의 Orthogonal Projection과 동일하지 않다. Phase 2에서는 **Surface Normal 시각화 → §3.4의 입사각 계산 → Ray–Plane Intersection 독립 검증**을 순서대로 진행한다.

**학습 완료 기준:** Definition → Dependency → Implementation → Observation → Validation → Explain. 최종 판정은 학습자에게 있다.

---

## 8. Phase 2 — Surface Normal, Incident Angle & Ray–Plane Intersection

### 8.1 Surface Normal과 좌표계 변환 (Normal Matrix)

삼각형 면을 이루는 두 변 벡터 `e_1 = v_1 - v_0`, `e_2 = v_2 - v_0`에 대해, 표면 법선 벡터(Surface Normal)는 두 접선 벡터와 모두 직교(`⟨n, e_1⟩ = 0`, `⟨n, e_2⟩ = 0`)해야 하므로 외적(Cross Product)으로 형성된다.

```math
\mathbf{n} = \mathbf{e}_1 \times \mathbf{e}_2, \qquad
\hat{\mathbf{n}} = \frac{\mathbf{n}}{\|\mathbf{n}\|_2}
```

Three.js의 `hit.face.normal`은 **메쉬의 Local Space(Object Space)** 기준이므로, World Space 벡터인 `ray.direction` (`d̂`)과 연산하려면 Model 단계(Local → World) 변환을 거쳐야 한다. 이때 메쉬에 비균등 스케일(Non-uniform Scale)이 적용되면 일반 Model 행렬 `M`은 표면과의 수직성을 깨뜨리므로, 직교성(`n^T e = 0`)을 보존하는 **Normal Matrix** `(M_{3×3}^{-1})^T`를 적용한다.

```math
\mathbf{n}_{\mathrm{world}} = \left(M_{3\times 3}^{-1}\right)^\top \mathbf{n}_{\mathrm{local}}, \qquad
\hat{\mathbf{n}}_{\mathrm{world}} = \frac{\mathbf{n}_{\mathrm{world}}}{\|\mathbf{n}_{\mathrm{world}}\|_2}
```

#### ❓ Q&A — Local Surface Normal을 World Space로 변환하는 과정은 MVP 파이프라인의 Modeling 단계에 해당하는가?

**맞다.** 좌표계 변환의 목적과 파이프라인 위치(`Local Space → World Space`)로 보면 MVP의 **Model 단계**에 해당한다.

다만 같은 Model 단계 안에서도 변환 대상에 따라 곱하는 행렬이 다르다.

- **꼭짓점(`v`) 및 표면 접선 벡터(`e`):** 일반 Model 행렬 `M`을 그대로 곱해 World Space로 보낸다.
- **표면 법선 벡터(`n`):** 비균등 스케일(Non-uniform Scale, 예: X축으로만 2배 확장)이 포함된 `M`을 그대로 곱하면 표면과 법선 사이의 수직(`90°`) 관계가 깨진다. 따라서 `n^T e = 0` 직교성을 유지하기 위해 `M`의 `3×3` 선형 변환 부분에서 유도된 **Normal Matrix** `(M_{3\times 3}^{-1})^T`를 사용한다.

#### ❓ Q&A — 왜 현재 실습 콘솔에서는 `Surface normal (local)`과 `Surface normal (world)`의 좌표값이 똑같이 출력되는가?

**세 메쉬(Box, Sphere, Cone)에 회전이나 스케일 없이 순수 평행이동(Pure Translation)만 적용되어 있기 때문이다.**

`raycaster.js`에서 세 메쉬는 `mesh.position.set((index - 1) * 2, 0, 0)`으로 위치만 이동했고 회전(`R = I`)과 스케일(`S = I`)은 기본값이다. Normal Matrix는 모델 행렬의 왼쪽 위 `3×3` 선형 변환 부분만 사용하므로 현재 `M_{3×3} = I_3`이고, 그 전치 역행렬 역시 단위행렬 `I_3`가 된다. 법선은 위치가 아닌 **방향 벡터**이므로 평행이동의 영향을 받지 않아 `localNormal`과 `worldNormal`이 동일하게 출력된다.

### 8.2 입사각 계산과 `[0, π]` 유일성 (MML §3.4)

MML §3.4에서 두 단위 벡터 사이의 각도 `ω`는 `arccos`의 일대일 대응(단사성)을 통한 **유일성(Uniqueness)**을 보장하기 위해 `[0, π]` 범위로 제한된다.

```math
\cos\omega = \langle \hat{\mathbf{d}}, \hat{\mathbf{n}}_{\mathrm{world}} \rangle, \qquad \omega \in [0, \pi]
```

기하학적으로 `d̂`는 표면 내부로 진입하고 `n̂_world`는 표면 외부로 솟아오르므로, 두 벡터의 꼬리를 교점 `p_hit`에 맞추면 사잇각 `ω`는 항상 둔각(`[π/2, π]`)이 된다. 우리가 원하는 예각인 **입사각 `θ ∈ [0, π/2]`**는 광선 방향을 반전시킨 `-d̂` (교점에서 카메라를 향하는 방향)와 법선 사이의 각도이므로 보각 관계 `θ = π - ω` (`180° - ω`)가 성립한다.

```math
\cos\theta = \langle -\hat{\mathbf{d}}, \hat{\mathbf{n}}_{\mathrm{world}} \rangle = -\langle \hat{\mathbf{d}}, \hat{\mathbf{n}}_{\mathrm{world}} \rangle, \qquad
\theta = \arccos\left(\mathrm{clamp}\left(-\langle \hat{\mathbf{d}}, \hat{\mathbf{n}}_{\mathrm{world}} \rangle, -1, 1\right)\right)
```

#### ❓ Q&A — `cos(ω)`의 각도 범위를 `[0, π]`로 제한하여 유일성(Uniqueness)을 확보할 때, 우리가 구하려는 입사각은 왜 `180° - ω`(둔각의 보각)가 되는가?

**광선 진행 방향 `d̂`는 표면 안쪽으로 파고들고, 법선 `n̂_world`는 표면 바깥쪽으로 솟아오르기 때문이다.**

1. **유일성 확보 (`ω ∈ [0, π]`):** `cos(ω)`는 우함수(`cos(-ω) = cos(ω)`)이므로 범위를 `[0, π]`(`0° ~ 180°`)로 제한해야 `arccos: [-1, 1] → [0, π]`가 일대일 대응이 되어 두 벡터의 사잇각 `ω`가 하나로 유일하게 결정된다.
2. **꼬리 맞춤과 보각 관계 (`θ = π - ω`):** 교점 `p_hit`에 두 벡터의 시작점(꼬리)을 일치시키면 `d̂`는 표면 아래쪽을, `n̂_world`는 표면 위쪽을 향하므로 사잇각 `ω`는 항상 `[90°, 180°]` 범위의 둔각이 된다. 우리가 원하는 예각 입사각 `θ ∈ [0°, 90°]`는 교점에서 카메라를 향해 되돌아나가는 반전 벡터 `-d̂`와 `n̂_world` 사이의 각도이므로 `θ = 180° - ω`가 성립하며, 삼각함수 항등식 `cos(π - ω) = -cos(ω)`에 의해 부호 반전 내적 `-⟨d̂, n̂_world⟩`와 정확히 일치한다.

### 8.3 Ray–Plane Intersection 닫힌 형태 유도 (MML §2.8 & §3.2)

먼저 평면(Hyperplane)의 기하학적 정의에서 각 기호의 역할은 다음과 같다.

- **`p_0` (평면의 고정 기준점, Known Anchor Point):** 평면의 공간상 위치를 고정하기 위해 **이미 알고 있는 평면 위의 한 점**이다. 예를 들어 바닥 평면(`y = 0`)을 검사할 때는 `(0, 0, 0)`을, 삼각형 메쉬의 면 평면을 검사할 때는 그 삼각형을 이루는 꼭짓점 `v_0`를 `p_0`로 잡는다. (이미 구해진 `p_hit`이 아니라, 교점을 찾기 전에 평면을 정의하는 기준점이다.)
- **`n̂` (평면의 단위 법선 벡터):** 기준점 `p_0`에서 평면과 수직으로 뻗어나가는 방향 벡터다.
- **`x` (평면 위에 있는지 판별할 임의의 후보 점):** `p_0`에서 `x`로 향하는 변위 벡터 `x - p_0`가 평면 위에 놓이려면 법선 `n̂`과 수직이어야 하므로, 평면의 방정식은 `⟨x - p_0, n̂⟩ = 0`이 된다.

이제 **광선 위의 임의의 점 `r(t) = o + t d̂` (`t ≥ 0`)를 평면의 후보 점 `x` 자리에 대입**하면, 광선이 평면을 통과하는 순간의 매개변수 `t = t_hit`을 구하는 방정식이 된다. 그 결과를 다시 광선 방정식에 넣은 점 `p_hit = o + t_hit d̂`가 바로 우리가 구하려는 최종 교점이다.

MML §3.2 내적의 쌍선형성(Bilinearity: 가법성과 동차성)을 이용해 `t_hit`을 닫힌 형태로 풀면 다음과 같다.

```math
\begin{aligned}
\langle (\mathbf{o} + t\hat{\mathbf{d}}) - \mathbf{p}_0, \hat{\mathbf{n}} \rangle &= 0 \\
\langle (\mathbf{o} - \mathbf{p}_0) + t\hat{\mathbf{d}}, \hat{\mathbf{n}} \rangle &= 0 \\
\langle \mathbf{o} - \mathbf{p}_0, \hat{\mathbf{n}} \rangle + t\langle \hat{\mathbf{d}}, \hat{\mathbf{n}} \rangle &= 0 \quad (\text{Bilinearity of Inner Product}) \\
t\langle \hat{\mathbf{d}}, \hat{\mathbf{n}} \rangle &= -\langle \mathbf{o} - \mathbf{p}_0, \hat{\mathbf{n}} \rangle = \langle \mathbf{p}_0 - \mathbf{o}, \hat{\mathbf{n}} \rangle \\
\therefore \quad t_{\mathrm{hit}} &= \frac{\langle \mathbf{p}_0 - \mathbf{o}, \hat{\mathbf{n}} \rangle}{\langle \hat{\mathbf{d}}, \hat{\mathbf{n}} \rangle} \qquad (\langle \hat{\mathbf{d}}, \hat{\mathbf{n}} \rangle \ne 0)
\end{aligned}
```

이 닫힌 형태의 분자와 분모는 각각 명확한 기하학적 역할을 갖는다.

- **분자 `⟨p_0 - o, n̂⟩` (초기 수직 간격):** `n̂`은 단위 벡터(`||n̂|| = 1`)이므로 변위 벡터 `p_0 - o`를 법선 방향으로 정사영(수직 투영)한 부호 있는 길이, 즉 **광선 원점 `o`와 평면 사이의 초기 수직 거리(높이 차이)**를 나타낸다.
- **분모 `⟨d̂, n̂⟩` (수직 접근 속도):** 광선이 `t`만큼 `1`단위 전진할 때마다 **법선 방향으로 수직 높이가 변하는 비율**이다.
- **분모 `⟨d̂, n̂⟩ = 0` (`d̂ ⊥ n̂`):** 광선 방향 `d̂`가 평면의 법선 `n̂`과 직교하므로 평면과 평행하다. 이때 분자 `⟨p_0 - o, n̂⟩`의 값에 따라 교점 0개(평행 분리) 또는 교점 무한개(평면 포함)로 나뉜다.
- **`t_hit < 0`:** 직선(Affine Line) 상의 교점이 광선 원점의 뒤쪽에 위치하여 전방 조건(`t ≥ 0`) 위배 (`Miss`).
- **`⟨d̂, n̂⟩ > 0`:** 광선이 평면의 뒷면(Back-face)에서 앞면으로 진입하는 교차.

#### ❓ Q&A — 분자 `⟨p_0 - o, n̂⟩`에서 왜 평면에 수직인 성분만 살아남는가? (2026-12-15)

**MML §2.8 Affine Subspace와 §3.6 Orthogonal Complement, §3.8.1 Projection onto One-Dimensional Subspaces의 재사용이다.**

영벡터를 포함하는 2차원 Direction Space와 이를 평행이동한 Affine Plane을 구분한다.

```math
U=\{\mathbf u\in\mathbb R^3\mid\langle\mathbf u,\hat{\mathbf n}\rangle=0\},
\qquad H=\mathbf p_0+U
```

여기서 단위 법선 `n̂`은 방향 벡터이므로 특정 공간상의 점에 고정되지 않는다. 원점이나 평면 위의 점, Ray Origin에 꼬리를 맞춰 표현해도 동일한 방향을 나타낸다.

평면 위의 임의의 점 `x`에 대해서는 `x - p_0 ∈ U`이므로

```math
\langle\mathbf x-\mathbf p_0,\hat{\mathbf n}\rangle=0
```

이다. 분자에 들어가는 `v = p_0 - o`는 두 점의 차이인 변위 벡터다. 이를 법선의 1차원 부분공간 `N = span(n̂) = U^⊥`에 정사영한다.

MML §3.8.1의 일반적인 1차원 정사영 공식에서 `b ≠ 0`이고, `b = n̂`는 단위벡터이므로:

```math
\pi_{\mathrm{span}(\mathbf b)}(\mathbf x)
=\frac{\langle\mathbf x,\mathbf b\rangle}{\|\mathbf b\|^2}\mathbf b
\quad\Longrightarrow\quad
\pi_N(\mathbf v)=\langle\mathbf v,\hat{\mathbf n}\rangle\hat{\mathbf n}
```

**Ray–Plane Intersection의 분자는 Projection Vector 자체가 아니라 그 벡터의 부호 있는 Scalar Component다.** 법선이 단위벡터이므로 그 절댓값이 실제 수직 거리와 같다.

Gram–Schmidt에서도 동일한 정사영을 사용한다. 다만 Gram–Schmidt에서는 기존 부분공간 위의 정사영을 **빼서 직교하는 Residual Vector를 구한 뒤 정규화**하고, 현재 Ray–Plane Intersection에서는 법선 방향의 스칼라 성분을 **추출**한다.

#### ❓ Q&A — 고등학교 기하와 벡터의 삼수선의 정리와 연결할 수 있는가?

**그렇다. 공간상의 점에서 평면에 수선을 내려 정사영점을 구하고, 그 점을 평면 위 기준점과 연결하는 기하학적 구조를 공유한다.** 다만 삼수선의 정리 자체는 직교 관계에 대한 정리이며, Ray–Plane Intersection에서는 같은 직교 분해 구조를 수직 거리 계산에 사용한다.

카메라 위치(Ray Origin) `o`를 아핀 평면 `H` 위로 정사영한 점을 `q = π_H(o)`라 두자. `p_0`는 이미 알고 있는 평면 위의 Support Point이며, `q`와 일치할 필요가 없다.

```text
             o (Ray Origin)
             ●
             │ ╲
             │   ╲  p_0 - o  (전체 변위)
       q - o │     ╲
             ▼       ↘
 H :  ────── q ──────► p_0 ───────────
             └─┘  p_0 - q       ↑ n̂
          수직의 발   (평면 내 성분)

      (3D 평면 H를 포함하는 단면의 개념도)
```

**내려찍고 → 연결한다:** 두 변위를 더하면 전체 변위가 된다.

```math
\mathbf p_0-\mathbf o
=\underbrace{(\mathbf q-\mathbf o)}_{\text{Normal Component}\in U^\perp}
+\underbrace{(\mathbf p_0-\mathbf q)}_{\text{Tangential Component}\in U}
```

두 벡터는 직교하며, 이는 MML §3.6의 직교직합 `R³ = U ⊕ U^⊥`에 해당한다. 내적의 가법성을 적용하면

```math
\begin{aligned}
\langle\mathbf p_0-\mathbf o,\hat{\mathbf n}\rangle
&=\langle\mathbf q-\mathbf o,\hat{\mathbf n}\rangle
+\underbrace{\langle\mathbf p_0-\mathbf q,\hat{\mathbf n}\rangle}_{=0}\\
&=\langle\mathbf q-\mathbf o,\hat{\mathbf n}\rangle.
\end{aligned}
```

따라서 평면 위 기준점 `p_0`을 바꿔도 분자는 동일하다. 바뀌는 변위는 Direction Space `U`에 속하며 법선과의 내적이 0이기 때문이다.

**수치 예시 (이론 복습용, Runtime 측정값 아님)**

`H: y = 2`, `U: y = 0`, `n̂ = (0,1,0)`, `o = (1,5,0)`, `p_0 = (4,2,0)`이라면 정사영점은 `q = (1,2,0)`이다.

```math
\begin{aligned}
\mathbf p_0-\mathbf o&=(3,-3,0)\\
\mathbf q-\mathbf o&=(0,-3,0)\\
\mathbf p_0-\mathbf q&=(3,0,0)\\
\langle\mathbf p_0-\mathbf o,\hat{\mathbf n}\rangle
&=0+(-3)+0=-3.
\end{aligned}
```

법선 방향은 위쪽이지만 평면으로 향하는 수직 성분은 아래쪽이므로 부호는 음수이며, 실제 수직 거리는 3 World Units다.

**삼수선의 정리와의 정확한 관계:** 평면 `H` 위에서 `p_0`를 지나는 직선 `ℓ`에 대해, `oq ⟂ H`이고 `qp_0 ⟂ ℓ`이면 `op_0 ⟂ ℓ`이다(퇴화하지 않는 경우). 평면 위 직선의 방향 벡터를 `w`라 하면, `w ∈ U`이므로 `⟨q-o,w⟩ = 0`이고 정사영된 선분의 직교 조건 `⟨p_0-q,w⟩ = 0`까지 만족한다. 따라서 `⟨p_0-o,w⟩ = 0`이다.

**Engineering Insight:** 현재 분자 계산에는 실제로 `q`를 먼저 구할 필요가 없다. 단위 법선과의 내적 한 번으로 평면에 수직인 변위의 스칼라 성분을 얻는다. 이는 과거의 삼수선 정리에서 사용한 기하학적 사고와 MML의 직교 분해를 연결하는 사례다. 삼수선의 정리가 Ray–Plane Intersection 공식 그 자체라는 뜻은 아니다.

#### ❓ Q&A — 법선 벡터의 꼬리를 옮기지 않고 반대벡터를 이용해 분자의 부호를 설명할 수 있는가? (2026-12-16)

**가능하다.** 평면 H의 단위 법선 n̂은 특정 점에 고정된 위치가 아니라 방향을 나타낸다. 같은 World Space에서 꼬리를 Ray Origin o로 옮겨 그려도 벡터의 성분, 노름, 직교 관계는 바뀌지 않는다. 이는 Homogeneous Coordinates에서 Point(w = 1)와 Direction(w = 0)을 구분했던 내용과도 연결된다. 여기서는 벡터의 표현 위치만 바꾸며, 평면이나 좌표계를 변환하는 것이 아니다.

그러나 법선의 꼬리를 평면 위 기준점 p_0에 그대로 둔 채, 변위의 반대벡터 o - p_0를 사용해도 된다. 두 벡터는 p_0에서 시작하도록 그릴 수 있고, MML §3.2 내적의 동차성(Homogeneity)에 의해

```math
\mathbf p_0-\mathbf o=-(\mathbf o-\mathbf p_0),
\qquad
\langle\mathbf p_0-\mathbf o,\hat{\mathbf n}\rangle
=-\langle\mathbf o-\mathbf p_0,\hat{\mathbf n}\rangle
```

이다.

**동일한 수치 예시:** H: y = 2, o = (1,5,0), p_0 = (4,2,0), n̂ = (0,1,0).

```text
    o ●       ↑ n̂
      │ ╲     │
      │   ╲   │
      │     ╲ │
    q ●───────● p_0 ───────── H : y = 2

    p_0 - o : o → p_0, 법선과 135°
    o - p_0 : p_0 → o, 법선과 45°
```

MML §3.4의 내적과 각도 관계를 적용하면 (Euclidean Inner Product 기준)

```math
\begin{aligned}
\langle\mathbf p_0-\mathbf o,\hat{\mathbf n}\rangle
&=3\sqrt2\cos135^\circ=-3,\\
-\langle\mathbf o-\mathbf p_0,\hat{\mathbf n}\rangle
&=-3\sqrt2\cos45^\circ=-3.
\end{aligned}
```

Standard Dot Product로도 동일하게 확인할 수 있다.

```math
-(-3,3,0)^\top(0,1,0)=-3
```

위 예시에서 반대벡터와 법선의 사잇각이 예각인 이유는 o가 법선이 향하는 쪽에 있기 때문이다. 다른 위치에서는 예각이라는 보장이 없지만, 내적의 부호 반전 관계는 항상 성립한다.

**두 가지 기하학적 해석의 비교**

| 관점 | 수학적 근거 | 이해할 수 있는 사실 |
|---|---|---|
| Orthogonal Decomposition | 직교직합 R³ = U ⊕ U^⊥, 내적의 가법성 | 평면과 평행한 성분은 사라지고 수직 성분만 남는 이유 |
| Opposite Vector (반대벡터, 역벡터) | 내적의 동차성, 두 벡터 사이의 각도 | 법선을 평면 위에 그린 상태에서도 분자의 부호를 설명할 수 있는 이유 |

두 방법 모두 동일한 내적을 해석하는 방식이며, Standard Dot Product는 어느 쪽에도 적용할 수 있다.

#### ❓ Q&A — 분모는 왜 단위 이동당 법선 방향 변위이며, 분자와 값의 범위가 다른가? (2026-12-16)

분자에서 사용했던 직교분해와 1차원 정사영을 Ray Direction에도 그대로 적용한다. 평면의 Direction Space를 U, 단위 법선을 n̂이라고 하면:

```math
\hat{\mathbf d}=\mathbf d_{\parallel}+\mathbf d_{\perp},
\quad
\mathbf d_{\parallel}\in U,\quad
\mathbf d_{\perp}\in U^\perp,
\quad
\mathbf d_{\perp}=\langle\hat{\mathbf d},\hat{\mathbf n}\rangle\hat{\mathbf n}.
```

이전 예시 H: y = 2, n̂ = (0,1,0)에서 d̂ = (0.8,-0.6,0)이라고 가정한다. d̂의 노름은 1이며, 평면과 평행한 성분은 (0.8,0,0), 수직 성분은 (0,-0.6,0)이다. 따라서 Standard Dot Product는 -0.6이다.

Ray r(t) = o + t d̂에서 d̂가 단위벡터이므로 t가 1 증가하면 Ray 위에서 1 World Unit 이동한다. 이 이동의 법선 방향 성분은 -0.6 World Units다. 즉 분모는 **단위 이동 거리당 부호 있는 법선 방향 변위의 비율**이다. 시간당 물리적 속도를 의미하지는 않는다.

**Cauchy–Schwarz Inequality와 두 벡터 사이의 각도 (MML §3.2–3.4)**

```math
|\langle\mathbf x,\mathbf y\rangle|\leq\|\mathbf x\|\|\mathbf y\|
```

분모에서는 두 벡터 모두 단위벡터이므로

```math
-1\leq\langle\hat{\mathbf d},\hat{\mathbf n}\rangle
=\cos\omega\leq1.
```

각도 ω를 [0,π]로 정의하는 이유는 arccos로 두 벡터 사이의 각도를 유일하게 결정하기 위해서다. 코사인값이 [-1,1]이라는 조건 자체가 각도를 [0,π]로 제한하는 것은 아니다.

반면 분자의 변위 벡터 v = p_0 - o는 일반적으로 단위벡터가 아니다. v ≠ 0일 때:

```math
\mathbf v=\|\mathbf v\|\hat{\mathbf v},
\qquad
\langle\mathbf v,\hat{\mathbf n}\rangle
=\|\mathbf v\|\cos\alpha.
```

여기서 Norm은 Magnitude이며, 단위 방향벡터를 원래 벡터로 복원하는 Scaling Factor로 사용된다. 내적의 동차성에 의해 Norm을 내적 밖으로 추출할 수 있다. 고정된 v에 대해서는 내적의 절댓값이 ||v|| 이하이지만, 카메라와 평면의 상대 위치가 자유롭게 변한다면 ||v||에는 고정된 상한이 없다. 따라서 분자가 취할 수 있는 전체 범위는 실수 전체다. v = 0이면 분자는 0이며, 이 경우 각도 α나 단위벡터 v̂를 정의할 필요가 없다.

**Norm의 비음수성과 Inner Product의 Positive Definiteness**

내적 Ω가 유도하는 Norm은 다음과 같다.

```math
\|\mathbf x\|_\Omega=\sqrt{\Omega(\mathbf x,\mathbf x)},
\qquad
\Omega(\mathbf x,\mathbf x)>0\quad(\mathbf x\ne\mathbf 0).
```

영벡터에서는 내적이 0이므로, Norm은 항상 [0,∞)에 속하고 영벡터일 때만 0이다. 일반적인 Scalar는 음수도 가능하지만 Norm 자체는 음수가 될 수 없다. 모든 노름이 반드시 내적으로부터 유도되는 것은 아니며, 이 설명은 Inner Product-induced Norm에 대한 것이다.

| 구분 | 분자 | 분모 |
|---|---|---|
| 첫 번째 벡터 | 변위 v = p_0 - o | 단위 방향 d̂ |
| 두 번째 벡터 | 단위 법선 n̂ | 단위 법선 n̂ |
| 각도 표현 | Magnitude × cos α (v ≠ 0) | cos ω |
| 가능한 전체 범위 | R (상대 위치가 자유로운 경우) | [-1,1] |
| 기하학적 의미 | 평면까지의 부호 있는 수직 간격 | 단위 이동당 부호 있는 수직 변위 |

**Engineering Insight:** 분자의 거리 정보는 보존하고, 분모에서는 방향의 정렬 정도를 이용한다. 두 값 모두 동일한 내적과 직교분해 원리를 재사용하며, 그 차이는 변위벡터의 Magnitude가 보존되는지에 있다.

**Mathematical Dependency (이번 복습 범위)**

```text
MML §2.8 Affine Subspace: H = p_0 + U
    ├── §3.2 Inner Product (Bilinearity, Positive Definiteness, Cauchy–Schwarz)
    ├── §3.3 Norm / Magnitude / Unit Vector
    ├── §3.4 Angle and Orthogonality
    ├── §3.6 Orthogonal Complement: R³ = U ⊕ U^⊥
    └── §3.8.1 Projection onto Lines
            ├── Gram–Schmidt: Projection 제거 → Residual
            └── Ray–Plane Intersection: Normal Scalar Component 추출
                    └── 삼수선의 정리와 공유하는 직교 분해 구조
```

> **📌 Revisiting Point (2026-12-16 복습 시작점 — Section 8.3):**
> - **오늘의 학습 범위(2026-12-15):** 분자 `⟨p_0 - o, n̂⟩`의 기하학적 의미를 Affine Subspace, 1차원 정사영, Gram–Schmidt의 Residual, Orthogonal Complement 및 삼수선의 정리와 연결했다.
> - **복습 결과(2026-12-16):** 직교분해와 반대벡터에 대한 내적의 동차성으로 분자의 수직 성분 및 부호를 이해했다.
> - **추가 학습 결과(2026-12-16):** 분모의 단위 이동당 수직 변위, Cauchy–Schwarz에 따른 값의 범위, Magnitude와 내적의 동차성, Positive Definiteness에 따른 Norm의 비음수성을 이해했다.
> - **현재 학습 시작점:** 분자·분모 각각의 부호 및 0 여부에 따른 Ray–Plane Intersection의 Case Analysis. 독립 코드 비교와 Runtime Validation은 아직 진행하지 않았다.
> - **후속 실습:** 회전·비균등 스케일 법선 검증 및 Ray–Plane Intersection의 독립 계산과 Three.js Runtime 비교. 기존 Phase 1 및 Phase 2 Slice 1의 검증 기록은 그대로 유지한다.

### 8.4 Phase 2 Slice 1 실제 런타임 관찰 결과 (Actual Runtime Observations — 2026-12-14)

`http://localhost:5173/?exercise=raycaster` 환경에서 Box, Sphere, Cone 세 메쉬를 순차 클릭하고 DevTools Console 및 Viewport의 청록색(Cyan) `ArrowHelper`를 직접 관찰·측정한 결과입니다.

| 검증 항목 | 실제 관찰 및 측정 수치 | 판정 |
|---|---|---|
| **Box 앞면(+Z) 법선 및 입사각** | `localNormal = (0, -0, 1)`, `worldNormal = (0, 0, 1)`, `\|\|worldNormal\|\| = 1`. `Raw angle ω = 127.6223°`, `Incident angle θ = 52.3777°` (`ω + θ = 180.0000°`) | PASS |
| **Sphere 곡면 법선 및 입사각** | `localNormal = worldNormal = (0.2902, 0.9565, -0.0286)`, `\|\|worldNormal\|\| = 1`. `Raw angle ω = 118.7733°`, `Incident angle θ = 61.2267°` (`ω + θ = 180.0000°`) | PASS |
| **Cone 경사면 법선 및 입사각** | `localNormal = worldNormal = (-0.8014, 0.4174, 0.4284)`, `\|\|worldNormal\|\| = 1`. `Raw angle ω = 113.1966°`, `Incident angle θ = 66.8034°` (`ω + θ = 180.0000°`) | PASS |
| **순수 평행이동 좌표계 불변성** | 세 메쉬 모두 회전·스케일 없이 평행이동(`mesh.position.set(...)`)만 적용되어 `M_{3×3} = I_3`이므로 `localNormal`과 `worldNormal`이 동일하게 출력됨 확인 | PASS |
| **회전·비균등 스케일 법선 변환** | 메쉬에 회전 또는 비균등 스케일을 적용한 뒤 `localNormal ≠ worldNormal` 분리 및 직교성 유지 검증 | 미측정 (후속 슬라이스 예정) |
