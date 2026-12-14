import * as THREE from "three";

export function createRaycasterPractice(scene, camera, renderer) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const targets = [
    new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0xff5555 }),
    ),
    new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0x55dd88 }),
    ),
    new THREE.Mesh(
      new THREE.ConeGeometry(0.6, 1.3, 32),
      new THREE.MeshBasicMaterial({ color: 0x5599ff }),
    ),
  ];

  targets.forEach((mesh, index) => {
    mesh.position.set((index - 1) * 2, 0, 0);
    mesh.userData.baseColor = mesh.material.color.getHex();
    scene.add(mesh);
  });

  // Snapshot of the 3D ray created by the most recent screen click.
  // depthTest is disabled so the learning aid remains visible over meshes.
  const rayLine = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0xffcc33, depthTest: false }),
  );
  rayLine.visible = false;
  rayLine.renderOrder = 10;
  scene.add(rayLine);

  const hitMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffff00, depthTest: false }),
  );
  hitMarker.visible = false;
  hitMarker.renderOrder = 11;
  scene.add(hitMarker);

  // Phase 2 Slice 1: World-space outward surface normal visualization at hit.point
  const normalArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(),
    0.9,
    0x00ffff,
    0.2,
    0.12,
  );
  normalArrow.visible = false;
  normalArrow.line.material.depthTest = false;
  normalArrow.cone.material.depthTest = false;
  normalArrow.renderOrder = 12;
  scene.add(normalArrow);

  renderer.domElement.addEventListener("click", (event) => {
    const rect = renderer.domElement.getBoundingClientRect();

    // Screen Coordinates → Normalized Device Coordinates
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    // Construct ray from camera through pointer
    raycaster.setFromCamera(pointer, camera);

    // Find intersections, sorted nearest first
    const intersects = raycaster.intersectObjects(targets, false);

    targets.forEach((mesh) => {
      mesh.material.color.setHex(mesh.userData.baseColor);
    });

    const hit = intersects[0] ?? null;
    const ray = raycaster.ray;
    // A miss is visualized for 12 world units; this does NOT limit the raycast.
    const end = hit ? hit.point.clone() : ray.at(12, new THREE.Vector3());

    rayLine.geometry.dispose();
    rayLine.geometry = new THREE.BufferGeometry().setFromPoints([
      ray.origin.clone(),
      end,
    ]);
    rayLine.visible = true;
    hitMarker.visible = Boolean(hit);

    console.log("Ray origin (world):", ray.origin.clone());
    console.log("Ray direction (unit):", ray.direction.clone());

    if (!hit) {
      normalArrow.visible = false;
      console.log("No intersection");
      return;
    }

    hit.object.material.color.setHex(0xffff00);
    hitMarker.position.copy(hit.point);

    // Ray(t) = origin + t * direction; with a unit direction, t is distance.
    const reconstructed = ray.at(hit.distance, new THREE.Vector3());
    console.log("Selected:", hit.object.uuid);
    console.log("Intersection point:", hit.point.clone());
    console.log("Distance (t_hit):", hit.distance);
    console.log("o + t_hit * d:", reconstructed);
    console.log("Reconstruction error:", reconstructed.distanceTo(hit.point));

    // Phase 2 Slice 1: Local Surface Normal → World Space via Normal Matrix (M^{-1})^T
    if (hit.face) {
      const localNormal = hit.face.normal.clone();
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(
        hit.object.matrixWorld,
      );
      const worldNormal = localNormal
        .clone()
        .applyMatrix3(normalMatrix)
        .normalize();

      normalArrow.position.copy(hit.point);
      normalArrow.setDirection(worldNormal);
      normalArrow.visible = true;

      // MML §3.4: raw angle ω ∈ [0, π] vs acute incident angle θ = π - ω ∈ [0, π/2]
      const rawDot = THREE.MathUtils.clamp(
        ray.direction.dot(worldNormal),
        -1,
        1,
      );
      const rawAngleDeg = THREE.MathUtils.radToDeg(Math.acos(rawDot));
      const cosTheta = THREE.MathUtils.clamp(
        -ray.direction.dot(worldNormal),
        -1,
        1,
      );
      const incidentAngleDeg = THREE.MathUtils.radToDeg(Math.acos(cosTheta));

      console.log("Surface normal (local):", localNormal);
      console.log("Surface normal (world):", worldNormal);
      console.log("||worldNormal||:", worldNormal.length());
      console.log("Raw angle ω (deg, d · n):", rawAngleDeg);
      console.log("Incident angle θ (deg, -d · n):", incidentAngleDeg);
    }
  });
}
