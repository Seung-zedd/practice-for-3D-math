# Raycasting — Mathematical Foundations

> **관련 학습:** MML §2.8 Affine Spaces · §3.3 Lengths and Distances · MVP의 Screen/NDC 좌표 변환(MML 외부 보충).
>
> **상태:** Phase 1 — Mesh Picking 구현 및 로컬 Runtime Validation 완료 (2026-12-12, Section 6 기록 완료). 다중 오브젝트 깊이 정렬(Depth Ordering)은 추가 검증 항목으로 남아 있으며, Surface Normal과 각도는 후속 실습이다.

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

#### ❓ Q&A — Affine Line의 방향벡터 $\mathbf d$는 반드시 단위벡터인가?

아니다. MML §2.8의 Affine Line에서 방향벡터는 **0이 아니기만 하면 된다**. 즉, $\mathbf d\ne\mathbf0$이면 충분하다. Three.js의 `Raycaster.setFromCamera(pointer, camera)`는 PerspectiveCamera에 대해 **정규화된 방향벡터**를 사용한다.

**노름(Norm)**은 벡터의 크기 $\|\mathbf d\|$이고, **정규화(Normalization)**는 0이 아닌 벡터를 자기 노름으로 나누어 단위벡터를 만드는 연산이다.

$$
\hat{\mathbf d}=\frac{\mathbf d}{\|\mathbf d\|},
\qquad \|\hat{\mathbf d}\|=1
$$

#### ❓ Q&A — Three.js에서는 왜 단위 방향벡터를 사용할까?

**Ray의 매개변수 $t$를 실제 거리(Distance)로 해석할 수 있기 때문이다.**

일반적인 Ray $\mathbf r(t)=\mathbf o+t\mathbf d$에서 $t\ge0$이면 실제 이동 거리는 $t\|\mathbf d\|$이다.

$$
\|\mathbf r(t)-\mathbf o\|=t\|\mathbf d\|
\quad\Longrightarrow\quad
\|\mathbf r(t)-\mathbf o\|=t
\quad\text{if}\quad\|\mathbf d\|=1
$$

따라서 현재 실습에서는 Three.js가 반환하는 `hit.distance`를 $t_{\mathrm{hit}}$로 사용하고, `ray.at(hit.distance, new THREE.Vector3())`로 교점을 재구성할 수 있다.

예를 들어 $\mathbf d=(3,4,0)$이면 $\|\mathbf d\|=5$이므로 $t=2$에서 이동 거리는 10이다. 이를 정규화해 $\hat{\mathbf d}=(3/5,4/5,0)$로 바꾸면 **같은 점까지** $t=10$만큼 이동하고 실제 거리도 10이다.

**Engineering Insight:** 정규화는 Ray의 진행 방향을 바꾸지 않고 **$t$의 거리 해석만 단순하게 만든다.** 이것은 Affine Line 자체의 필수 조건이 아니라, Raycaster에서 사용하는 표현 방식이다.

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

### 6.1 예상 결과 (Expected Results — 이론적 예측)

1. **Screen $\to$ NDC 역변환 매핑:**
   - 캔버스 정중앙 클릭 시 $(0, 0)$, 좌상단 클릭 시 $(-1, +1)$, 우하단 클릭 시 $(+1, -1)$로 변환된다.
2. **Ray 원점($\mathbf{o}$)과 단위 방향 벡터($\hat{\mathbf{d}}$) 분리:**
   - `ray.origin` ($\mathbf{o}$)은 화면의 어느 픽셀을 클릭하든 현재 카메라의 World Space 좌표로 고정된다.
   - 클릭한 $(u, v) \to \text{NDC}$ 좌표는 광선의 방향 벡터 $\hat{\mathbf{d}}$ (`ray.direction`)를 결정하며, 유클리드 노름 불변량 $\|\hat{\mathbf{d}}\|_2 = \sqrt{d_x^2 + d_y^2 + d_z^2} = 1$을 항상 만족한다.
3. **교점 재구성 정합성 (Intersection Reconstruction):**
   - 정규화된 방향 벡터 덕분에 파라미터 $t_{\text{hit}}$이 실제 거리(`hit.distance`)와 일치하므로, $\mathbf{p}_{\text{reconstructed}} = \mathbf{o} + t_{\text{hit}}\hat{\mathbf{d}}$ (`ray.at(hit.distance)`)로 복원한 점과 `hit.point` 사이의 오차는 부동소수점 한계 범위($\text{Error} \approx 0$) 내에 수렴한다.
4. **시각화 및 동적 갱신 일관성:**
   - Hit 시 대상 메쉬가 노란색으로 하이라이트되고, 카메라 원점 $\mathbf{o}$에서 교점 $\mathbf{p}_{\text{hit}}$까지만 노란색 Ray 선분과 교점 마커가 그려진다.
   - 카메라를 Orbit 회전한 뒤 다시 클릭하면 갱신된 카메라 위치 $\mathbf{o}$와 새 시선 방향 $\hat{\mathbf{d}}$ 기준으로 Ray가 재계산된다.

---

### 6.2 실제 런타임 관찰 결과 (Actual Runtime Observations — 2026-12-12)

`npm run dev` 실행 후 `http://localhost:5173/?exercise=raycaster` 환경에서 브라우저 DevTools Console 및 3D Viewport를 통해 직접 측정·관찰한 결과입니다.

| 검증 항목 | 실제 관찰 및 측정 수치 | 판정 |
|---|---|---|
| **Ray 원점 ($\mathbf{o}$)** | 초기 시점 클릭 시 `Vector3(3.01, 2.97, 5.01)` 부근 고정 확인. 카메라 Orbit 회전 후 `Vector3(-5.26, 3.16, -2.33)`으로 새 카메라 월드 좌표에 맞춰 정상 갱신됨 | PASS |
| **단위 벡터 노름 ($\|\hat{\mathbf{d}}\|_2$)** | Orbit 후 Sphere Hit 로그 기준 $\hat{\mathbf{d}} = (0.8118, -0.4362, 0.3884)$ 측정 $\rightarrow \|\hat{\mathbf{d}}\|_2 = \sqrt{0.8118^2 + (-0.4362)^2 + 0.3884^2} \approx 1.0000$ | PASS |
| **교점 재구성 ($\mathbf{o} + t_{\text{hit}}\hat{\mathbf{d}}$)** | `hit.distance` ($t_{\text{hit}} = 6.0823$) 대입 시 `o + t_hit * d`가 `hit.point` `(-0.3183, 0.5050, 0.0369)`와 일치함 | PASS |
| **재구성 오차 (Reconstruction Error)** | 콘솔 실측값 `0` 및 `9.9301e-16` 확인 (IEEE 754 배정밀도 부동소수점 한계 오차 수준) | PASS |
| **Viewport 시각화 (Hit / Miss)** | 클릭 직후에는 시선축과 Ray가 겹쳐 점으로 보이나, Orbit 회전 시 카메라 원점 $\mathbf{o}$에서 표면 교점 마커까지 정확히 멈추는 노란색 Ray 직선과 메쉬 하이라이트 확인. 빈 공간 클릭 시 `No intersection` 로그 출력 | PASS |
| **다중 오브젝트 깊이 정렬 (Depth Ordering)** | 카메라 시선축 상에 두 오브젝트를 겹치도록 배치한 뒤 가장 가까운 `intersects[0]`만 선택되는지 검증 | 미측정 (추후 검증 예정) |

## 7. Engineering Insights

**수학의 재사용:** MVP에서 3D → 2D 화면을 만들었다면, Raycasting은 그 화면 좌표를 다시 NDC로 바꾸고 카메라 Pose/Projection을 통해 3D **Ray**를 얻는다. NDC만으로 깊이 하나를 정할 수는 없다.

**Affine Geometry:** `L = o + span(d)`를 `t ≥ 0`으로 제한한 Ray가 3D 공간 선택의 기본 객체다. **§2.8 Affine Space → Ray → Intersection → Spatial Interaction**이라는 연결이 성립한다.

**Distance ≠ Depth:** 교점까지의 직선거리와 카메라 전방축 깊이를 혼동하지 않는다.

**Game / XR 활용:** 마우스 Picking은 게임의 명중 판정, XR 시선 및 컨트롤러 포인터 선택과 연결된다. 다만 **Hitbox는 충돌 영역**, **Intersection은 교차 결과**로 다른 개념이며, Mesh Picking이 모든 게임 충돌 시스템을 대체하지는 않는다.

**Limitations / Next Slice:** Ray는 마지막 클릭 당시의 스냅샷이다. Perspective Projection은 §3.8의 Orthogonal Projection과 동일하지 않다. 다음 실습에서는 아직 구현하지 않은 **Surface Normal 시각화 → §3.4의 각도 계산 → Ray–Plane Intersection 독립 검증**을 다룬다.

**학습 완료 기준:** Definition → Dependency → Implementation → Observation → Validation → Explain. 최종 판정은 학습자에게 있다.
