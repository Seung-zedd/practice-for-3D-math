# Raycasting: 수학 × 코드 × Runtime Observation

> MML §2.8 Affine Spaces, §3.3 Distances, §3.4 Angles, §3.8 Projections → Three.js의 공간 선택.
>
> **상태:** Phase 1 (마우스 Picking) 구현. 기존 선택/교점 로그는 브라우저에서 확인했으며, 새로 추가한 Ray 선과 수치 검증은 로컬 실행으로 확인해야 한다. Surface Normal과 각도는 후속 실습이다.

## 실행

```sh
npm install
npm run dev
```

브라우저에서 `http://localhost:5173/?exercise=raycaster` 실행. Vite가 다른 포트를 쓰면 표시된 포트를 이용한다.

- 빨강 Box / 초록 Sphere / 파랑 Cone을 각각 클릭하면 선택한 물체가 노란색으로 바뀐다.
- 클릭 시 **노란 선**은 카메라의 World-space 위치에서 출발하는 Ray의 스냅샷이다.
- 물체에 맞으면 노란 점이 표면 교점에 표시되고, 비어 있는 곳을 클릭하면 `No intersection`을 출력한다.
- 화면에서 드래그하여 카메라를 움직여도 기존 노란 선은 클릭 당시의 **World-space 스냅샷**으로 남는다. 다시 클릭해 갱신한다.

## 1. Screen → NDC: MVP Viewport Mapping의 역방향

이전에 학습한 화면 좌표 변환:

$$
x_{screen}=\frac{x_{NDC}+1}{2}W,\qquad
y_{screen}=\frac{1-y_{NDC}}{2}H
$$

이번에는 마우스 위치로부터 NDC를 구한다.

$$
x_{NDC}=\frac{2u}{W}-1,\qquad
y_{NDC}=1-\frac{2v}{H}
$$

`u = event.clientX - rect.left`, `v = event.clientY - rect.top`은 Canvas의 좌상단을 기준으로 한 클릭 위치다.

```js
pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
```

**검증:** Canvas 중앙을 클릭하면 `pointer ≈ (0, 0)`. 왼쪽/오른쪽 경계는 `x_NDC ≈ -1/+1`.

## 2. NDC → 3D Ray: Affine Line의 재사용

MML §2.8의 Affine Line은 다음과 같다.

$$
L=\{\mathbf{o}+t\mathbf{d}\mid t\in\mathbb R\}
$$

Ray는 그 직선을 **전방으로만 제한한 부분집합**이다. Ray 자체는 일반적으로 Affine Subspace는 아니다.

$$
\boxed{\mathbf r(t)=\mathbf o+t\mathbf d,\quad t\ge0}
$$

- `o`: **World Space에서의 카메라 위치** (View Space라면 카메라 원점)
- `d`: 클릭 위치를 향하는 **정규화된 World-space 방향벡터**
- `t`: 방향벡터가 단위길이이므로 Ray 시작점부터의 거리

```js
raycaster.setFromCamera(pointer, camera);
const ray = raycaster.ray; // ray.origin, ray.direction
```

이 API가 클릭 위치를 카메라의 Projection과 World Transformation을 고려해 3D Ray로 만든다. **Screen → 3D Point 한 개를 복원하는 과정이 아니다.** 화면의 한 점에서 가능한 깊이들이 하나의 Ray를 이룬다.

좌표축은 `AxesHelper`가 표시하며 (빨강 X, 초록 Y, 파랑 Z), **파란 Z축 자체가 Ray는 아니다.** 카메라 중심을 클릭한 경우 Ray가 카메라 전방 방향과 일치한다.

## 3. Ray → Mesh Intersection: 거리와 교점 검증

```js
const intersects = raycaster.intersectObjects(targets, false);
const hit = intersects[0] ?? null; // 가장 가까운 교점

if (hit) {
  const reconstructed = ray.at(hit.distance, new THREE.Vector3());
  console.log("Reconstruction error:", reconstructed.distanceTo(hit.point));
}
```

$$
\boxed{\mathbf p_{hit}=\mathbf o+t_{hit}\mathbf d}
$$

`hit.distance = t_hit` (World-space 단위), `hit.point`는 실제 Mesh Surface 교점이다.

**검증 기준:** `o + t_hit * d`와 `hit.point`가 거의 같아야 한다. 부동소수점 오차 때문에 `Reconstruction error`는 0 또는 0에 매우 가까운 값이면 된다.

**Depth 구분:** `hit.distance`는 Ray 방향을 따라 잰 거리이고, MVP의 `d=-z_camera`는 카메라 전방 축으로 잰 깊이다. 일반적으로 서로 다르다.

**시각화 범위:** 빈 공간 클릭 시 노란 선을 12 World Units만 그리지만, 이것은 **그림의 길이만 제한**한다. Intersection 탐색의 최대 거리를 제한하는 기능은 아니다.

## 4. Runtime Observation 체크리스트

- [ ] Box, Sphere, Cone을 클릭하면 각 Mesh만 노란색으로 강조된다.
- [ ] 선택한 물체 표면까지 노란 Ray 선이 이어지고 노란 교점 마커가 나타난다.
- [ ] Console의 `Ray origin`, `Ray direction`, `Distance (t_hit)`, `Intersection point`를 확인한다.
- [ ] `o + t_hit * d`가 `Intersection point`와 일치하고 `Reconstruction error ≈ 0`이다.
- [ ] 빈 공간 클릭은 `No intersection`이 출력되며 교점 마커가 사라진다.
- [ ] 카메라 Orbit 후 재클릭하면 Ray의 원점/방향과 교점이 새 시점에 맞게 바뀐다.

## 5. Phase 2 — 아직 구현하지 않은 내용

- Surface Normal 벡터 시각화 및 World-space 변환 검증
- Ray Direction과 Surface Normal의 내적을 통한 입사각 계산
- Ray–Plane Intersection을 손계산해 Three.js 결과와 비교

**학습 루프:** Understand → Decide → Implement → Observe → Validate → Explain. 코드 실행과 클릭 성공만으로 모든 수학적 검증이 완료된 것은 아니다.

관련 코드: [raycaster.js](../src/Analytic_Geometry/raycaster.js), [main.js](../src/main.js), [init.js](../src/init.js)
