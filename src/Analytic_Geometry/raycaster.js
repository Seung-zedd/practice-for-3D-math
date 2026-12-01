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

    if (intersects.length === 0) {
      console.log("No intersection");
      return;
    }

    const hit = intersects[0];
    hit.object.material.color.setHex(0xffff00);

    console.log("Selected:", hit.object.uuid);
    console.log("Intersection point:", hit.point);
    console.log("Distance:", hit.distance);
  });
}
