# Raycasting — Mathematical Foundations

> **관련 학습:** MML §2.8 Affine Spaces · §3.3 Lengths and Distances · MVP의 Screen/NDC 좌표 변환(MML 외부 보충).
>
> **상태:** Phase 1 — Mesh Picking 구현. 기존 물체 선택/Intersection 로그는 사용자의 이전 실행에서 관찰했다. 새로 추가한 Ray 시각화·교점 마커·수치 검증은 **로컬 Runtime 확인 전**이다. 따라서 이 문서는 완료 보고서가 아닌 검증 가능한 학습 문서다.

## 1. Learning Objective

**구현 목표:** Canvas 마우스 클릭에서 3D Ray를 구성하고, Ray가 만나는 가장 가까운 Mesh를 선택하며, Ray와 교점을 화면/Console에 표시한다.

**수학적 목표**
- 이전 MVP의 **NDC → Screen Coordinates** 변환을 역으로 활용하여, 클릭 위치의 **Screen → NDC** 좌표를 계산한다.
- MML §2.8의 Affine Line을 한 방향으로 제한해 Ray를 이해한다.
- §3.3의 거리 개념으로 `p_hit = o + t_hit d`가 성립하는지 수치로 검증한다.
- World Space, Camera/View Space, NDC의 역할을 구분한다.

**현재 범위:** Mouse Picking. Surface Normal과 입사각(§3.4), Ray–Plane Intersection의 독립 유도는 후속 실습이다.

## 2. Mathematical Definition

### 2.1 Screen → NDC: MVP Viewport Mapping의 역변환

화면의 좌상단을 원점, 아래쪽을 +Y로 두면 이전 MVP의 식은 다음과 같다.

$$
x_{\mathrm{screen}}=\frac W2(x_{\mathrm{NDC}}+1),\qquad
y_{\mathrm{screen}}=\frac H2(1-y_{\mathrm{NDC}})
$$

이번에는 클릭 위치 `(u,v)`로부터 NDC를 계산한다.

$$
\boxed{x_{\mathrm{NDC}}=\frac{2u}{W}-1,\qquad
y_{\mathrm{NDC}}=1-\frac{2v}{H}}
$$

- `u = event.clientX - rect.left`, `v = event.clientY - rect.top`: Canvas 기준 CSS 픽셀
- `W = rect.width`, `H = rect.height`: Canvas의 화면상 크기
- Canvas 중앙 `(W/2,H/2)` → NDC `(0,0)`

이 2D 좌표 변환 자체는 Affine Mapping이다. 그러나 Perspective Ray 생성 전체가 Affine Mapping이라는 뜻은 아니다.

### 2.2 Affine Line → Ray

MML §2.8에서 `U = span(d)`를 Direction Space로 하는 Affine Line은

$$
L=\{\mathbf o+t\mathbf d\mid t\in\mathbb R\},\qquad\mathbf d\ne\mathbf 0
$$

이고, Raycasting에서는 전방으로만 진행하므로

$$
\boxed{\mathbf r(t)=\mathbf o+t\mathbf d,\quad t\ge0}
$$

로 제한한다. **Ray는 Affine Line의 일부지만 일반적으로 Affine Subspace는 아니다.**

- `o` = World-space 카메라 위치 (Ray Origin)
- `d` = World-space 단위 방향벡터, `||d|| = 1`
- `t` = `d`가 단위벡터일 때 Origin부터 이동한 실제 거리

#### ❓ Q&A — Affine Line의 방향벡터 \(\mathbf d\)는 반드시 단위벡터인가?

아니다. MML §2.8의 Affine Line에서 방향벡터는 **0이 아니기만 하면 된다**. 즉, \(\mathbf d\ne\mathbf0\)이면 충분하다. Three.js의 `Raycaster.setFromCamera(pointer, camera)`는 PerspectiveCamera에 대해 **정규화된 방향벡터**를 사용한다.

**노름(Norm)**은 벡터의 크기 \(\|\mathbf d\|\)이고, **정규화(Normalization)**는 0이 아닌 벡터를 자기 노름으로 나누어 단위벡터를 만드는 연산이다.

$$
\hat{\mathbf d}=\frac{\mathbf d}{\|\mathbf d\|},
\qquad \|\hat{\mathbf d}\|=1
$$

#### ❓ Q&A — Three.js에서는 왜 단위 방향벡터를 사용할까?

**Ray의 매개변수 \(t\)를 실제 거리(Distance)로 해석할 수 있기 때문이다.**

일반적인 Ray \(\mathbf r(t)=\mathbf o+t\mathbf d\)에서 \(t\ge0\)이면 실제 이동 거리는 \(t\|\mathbf d\|\)이다.

$$
\|\mathbf r(t)-\mathbf o\|=t\|\mathbf d\|
\quad\Longrightarrow\quad
\|\mathbf r(t)-\mathbf o\|=t
\quad\text{if}\quad\|\mathbf d\|=1
$$

따라서 현재 실습에서는 Three.js가 반환하는 `hit.distance`를 \(t_{\mathrm{hit}}\)로 사용하고, `ray.at(hit.distance, new THREE.Vector3())`로 교점을 재구성할 수 있다.

예를 들어 \(\mathbf d=(3,4,0)\)이면 \(\|\mathbf d\|=5\)이므로 \(t=2\)에서 이동 거리는 10이다. 이를 정규화해 \(\hat{\mathbf d}=(3/5,4/5,0)\)로 바꾸면 **같은 점까지** \(t=10\)만큼 이동하고 실제 거리도 10이다.

**Engineering Insight:** 정규화는 Ray의 진행 방향을 바꾸지 않고 **\(t\)의 거리 해석만 단순하게 만든다.** 이것은 Affine Line 자체의 필수 조건이 아니라, Raycaster에서 사용하는 표현 방식이다.

**좌표계 전제:** View Space에서 카메라의 위치는 원점 `(0,0,0)`이다. 이 실습의 `raycaster.ray.origin`은 World Space로 표현된다.

### 2.3 Intersection과 Distance

Mesh 표면과 처음 교차한 점이 `p_hit`라면

$$
\boxed{\mathbf p_{\mathrm{hit}}=\mathbf o+t_{\mathrm{hit}}\mathbf d,\qquad t_{\mathrm{hit}}\ge0}
$$

이고, `||d|| = 1`이라면

$$
t_{\mathrm{hit}}=\|\mathbf p_{\mathrm{hit}}-\mathbf o\|
$$

이다. 따라서 재구성 오차는

$$
\boxed{\varepsilon=\|(\mathbf o+t_{\mathrm{hit}}\mathbf d)-\mathbf p_{\mathrm{hit}}\|\approx0}
$$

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
                            │     └── Affine Line → Ray (t ≥ 0)
                            │
                            └── Lengths and Distances (MML §3.3)
                                  └── ||direction|| = 1
                                        └── Ray–Mesh Intersection
                                              └── p_hit = o + t_hit d
~~~

**호출한 Mathematical Dependencies**

1. **MVP:** 클릭 위치를 NDC로 바꿀 때 기존 Screen Mapping을 역으로 사용한다.
2. **Vector Operations + §2.8:** 시작점과 방향벡터로 Ray를 기술한다.
3. **§3.3:** 방향벡터가 정규화되어 있으므로 `t_hit`를 거리로 해석하고 오차를 측정한다.

**호출하지 않은 것:** §3.4의 내적/각도는 차후 Surface Normal 실습에서 사용한다. §3.8 정사영 공식은 이번 Ray 생성이나 교점 판정의 수학적 전제가 아니다.

## 4. Mathematics → Three.js Mapping

| Mathematical Concept | Three.js Implementation | 관찰 대상 |
|---|---|---|
| Canvas-local 클릭점 `(u,v)` | `event.clientX/Y`, `getBoundingClientRect()` | 클릭 위치 |
| Inverse Viewport Mapping | `pointer.x`, `pointer.y` | NDC |
| Camera Projection / Pose | `THREE.PerspectiveCamera`, `OrbitControls` | Ray 방향과 원점 |
| Ray `o + td` | `raycaster.setFromCamera(pointer,camera)` | `ray.origin`, `ray.direction` |
| Ray–Mesh Intersection | `raycaster.intersectObjects(targets,false)` | 거리순 교점 배열 |
| Closest Hit `p_hit` | `intersects[0]`, `hit.point` | 표면 교점 |
| Distance `t_hit` | `hit.distance` | Ray Origin부터의 거리 |
| Reconstruct `o + t_hit d` | `ray.at(hit.distance,new THREE.Vector3())` | `Reconstruction error` |
| Visual Observation | `THREE.Line`, `hitMarker`, Mesh 색상 변경 | Ray·교점·선택 강조 |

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

현재 코드는 클릭한 Ray를 노란 `THREE.Line`으로 시각화하고 Hit에 노란 마커를 배치한다. 선택한 Mesh는 노란색으로 강조된다.

- Hit가 없으면 선을 12 World Units까지만 **그리지만**, 이는 실제 Raycast의 탐색 거리를 제한하지 않는다.
- `depthTest: false` 설정은 선과 마커를 눈에 잘 보이도록 하는 시각화 옵션이다.
- Ray 선은 **마지막 클릭 당시 World-space 상태의 스냅샷**이므로, Orbit 후 자동으로 이동하지 않으며 재클릭해야 바뀐다.
- 빨강/초록/파랑 `AxesHelper`는 X/Y/Z축이며, 특히 파란 Z축과 Ray는 서로 다르다.

### 5.4 Mathematical Reconstruction

실제 소스에서 Hit가 존재할 때 수행하는 검증:

~~~js
const reconstructed = ray.at(hit.distance, new THREE.Vector3());
console.log("Ray origin (world):", ray.origin.clone());
console.log("Ray direction (unit):", ray.direction.clone());
console.log("Intersection point:", hit.point.clone());
console.log("Distance (t_hit):", hit.distance);
console.log("o + t_hit * d:", reconstructed);
console.log("Reconstruction error:", reconstructed.distanceTo(hit.point));
~~~

위는 관계를 보여주기 위해 로그를 모은 발췌다. 실제 코드에서는 `ray`를 `raycaster.ray`에서 가져오며 Hit가 없을 때 `hit.distance`를 참조하지 않는다.

## 6. Verification

**TEST PASS ≠ ENGINEERING DONE.** 예상 결과와 실제 관찰을 분리하고, 측정하지 않은 수치나 완료 상태를 작성하지 않는다.

| 시나리오 | 예상 결과 | 실제 관찰 / 상태 |
|---|---|---|
| 세 Mesh 각각 클릭 | 선택한 물체가 노란색, `Selected`/`Intersection point` 출력 | **이전 실행에서 기본 선택/교점 로그 관찰; 최신 버전 재확인 필요** |
| Ray 선과 교점 마커 | Camera Origin에서 Hit까지 노란 선, 표면에 노란 점 | **미검증** |
| 방향벡터 조건 확인 | `||ray.direction|| ≈ 1` | **미검증** |
| 수학적 교점 재구성 | `o + t_hit d ≈ hit.point`, `Reconstruction error ≈ 0` | **미검증** |
| Canvas 중앙 클릭 | 디버거에서 `pointer ≈ (0,0)` | **미검증** |
| 빈 공간 클릭 | `No intersection`, Hit 마커 숨김 | **미검증** |
| 카메라 Orbit 후 재클릭 | 새 World-space Origin/Direction에 대응하는 Ray | **미검증** |

**기록할 Runtime Evidence:** 클릭 위치, `ray.origin`, `ray.direction`, `hit.point`, `hit.distance`, 실제 `Reconstruction error` 값. 결과가 예상과 다르면 좌표계, 카메라 상태, 정규화 여부, 사용한 Mesh 순으로 원인을 추적한다.

**현재 완료 판정:** 기본 Picking 동작은 일부 관찰했지만, 새 시각화/수치 검증에 대한 Runtime Validation은 끝나지 않았다. 최종 완료 여부는 학습자가 직접 판단한다.

## 7. Engineering Insights

**수학의 재사용:** MVP에서 3D → 2D 화면을 만들었다면, Raycasting은 그 화면 좌표를 다시 NDC로 바꾸고 카메라 Pose/Projection을 통해 3D **Ray**를 얻는다. NDC만으로 깊이 하나를 정할 수는 없다.

**Affine Geometry:** `L = o + span(d)`를 `t ≥ 0`으로 제한한 Ray가 3D 공간 선택의 기본 객체다. **§2.8 Affine Space → Ray → Intersection → Spatial Interaction**이라는 연결이 성립한다.

**Distance ≠ Depth:** 교점까지의 직선거리와 카메라 전방축 깊이를 혼동하지 않는다.

**Game / XR 활용:** 마우스 Picking은 게임의 명중 판정, XR 시선 및 컨트롤러 포인터 선택과 연결된다. 다만 **Hitbox는 충돌 영역**, **Intersection은 교차 결과**로 다른 개념이며, Mesh Picking이 모든 게임 충돌 시스템을 대체하지는 않는다.

**Limitations / Next Slice:** Ray는 마지막 클릭 당시의 스냅샷이다. Perspective Projection은 §3.8의 Orthogonal Projection과 동일하지 않다. 다음 실습에서는 아직 구현하지 않은 **Surface Normal 시각화 → §3.4의 각도 계산 → Ray–Plane Intersection 독립 검증**을 다룬다.

**학습 완료 기준:** Definition → Dependency → Implementation → Observation → Validation → Explain. 최종 판정은 학습자에게 있다.
