// ========================================================================================
// VARIABLES & CONSTANTS
// ========================================================================================
const canvas = document.querySelector(".plinko-board");
const ctx = canvas.getContext("2d");

const bounceSounds = Array.from({ length: 10 }, () => new Audio("assets/sounds/collision.mp3"));

const gravity = 2000;
const puckRadius = 15;
const pucks = [];
const rows = 12;
const pegSpacing = 78;
const wallPadding = 20;
const slotHeight = 100;
let slotWidth = 100;
const slotCount = 9;
const dividers = [];
const pegs = [];
let leftWallTriangles = [];
let rightWallTriangles = [];
let lastTime = 0;

let options = {
  option1: "Option 1",
  option2: "Option 2",
  option3: "Option 3",
  option4: "Option 4",
  option5: "Option 5",
  option6: "Option 6",
  option7: "Option 7",
  option8: "Option 8",
  option9: "Option 9",
};

const previewPuck = {
  x: canvas.width / 2,
  y: 40,
};

// ========================================================================================
// DRAW FUNCTIONS
// ========================================================================================

/**
 * Draws a semi-transparent preview puck at the current mouse position.
 */
function drawPreviewPuck() {
  ctx.beginPath();
  ctx.arc(previewPuck.x, previewPuck.y, puckRadius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 0, 0, 0.4)";
  ctx.fill();
  ctx.closePath();
}

/**
 * Draws all active pucks on the canvas.
 */
function drawPucks() {
  pucks.forEach(puck => {
    const gradient = ctx.createRadialGradient(
      puck.x,
      puck.y,
      puckRadius * 0.7,
      puck.x,
      puck.y,
      puckRadius
    );
    gradient.addColorStop(0, "rgba(255,50,50,0.8)");
    gradient.addColorStop(1, "rgba(150,0,0,1)");

    ctx.beginPath();
    ctx.arc(puck.x, puck.y, puckRadius - ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();

    // Optional subtle outer stroke
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(100,0,0,0.8)";
    ctx.stroke();
    ctx.closePath();
  });
}

/**
 * Draws wall triangles on the left or right side.
 * @param {*} triangles Array of triangle objects with tip, baseLeft, and baseRight points.
 *
 */
function drawWallTriangles(triangles) {
  ctx.save();
  ctx.fillStyle = "#8b5e3c";

  triangles.forEach(tri => {
    ctx.beginPath();
    ctx.moveTo(tri.tip.x, tri.tip.y);
    ctx.lineTo(tri.baseLeft.x, tri.baseLeft.y);
    ctx.lineTo(tri.baseRight.x, tri.baseRight.y);
    ctx.closePath();
    ctx.fill();
  });

  ctx.restore();
}

/**
 * Draws the slots at the bottom with dividers and option text.
 */
function drawSlots() {
  const baseY = canvas.height - slotHeight;

  ctx.save();

  // Draw vertical dividers
  ctx.fillStyle = "#d2b48c";
  dividers.forEach(div => {
    // Draw the vertical wall
    ctx.fillRect(div.side.x - 2, div.side.y, div.side.w, div.side.h); // 4px wide wall

    // Draw the top circle
    ctx.beginPath();
    ctx.arc(div.top.x, div.top.y, div.top.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.closePath();
  });

  // Draw text rotated vertically in each slot
  ctx.fillStyle = "#333";
  ctx.font = "16px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  const optionValues = Object.values(options);
  optionValues.forEach((text, i) => {
    const xCenter = i * slotWidth + slotWidth / 2;
    const yTop = baseY + 30; // padding from top of slot

    ctx.save();
    ctx.translate(xCenter, yTop);
    ctx.rotate(Math.PI / 2);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  });

  ctx.restore();
}

/**
 * Draws all pegs on the canvas.
 */
function drawPegs() {
  ctx.save();
  ctx.fillStyle = "#d9b382"; // wood color for pegs

  pegs.forEach(peg => {
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.closePath();
  });

  ctx.restore();
}

// ========================================================================================
// CREATE/SETUP FUNCTIONS
// ========================================================================================

/**
 * Creates wall triangles on the left or right side.
 * @param {*} wallX X position of the wall (0 for left, canvas.width for right)
 * @param {*} isLeftWall Boolean indicating if it's the left wall
 * @returns
 */
function createWallTriangles(wallX, isLeftWall) {
  const triangles = [];
  const baseY = canvas.height - slotHeight - 40; // same as slot base height

  for (let row = 1; row < rows; row += 2) {
    // every 2nd row
    const tipY = baseY - row * (pegSpacing / 2);

    const width = slotWidth / 2; // triangle horizontal size
    const height = pegSpacing; // vertical distance to tip

    const tipX = isLeftWall ? wallX + width : wallX - width; // tip points inward
    const baseLeftX = isLeftWall ? wallX : wallX - width;
    const baseRightX = isLeftWall ? wallX : wallX + width;

    triangles.push({
      tip: { x: tipX, y: tipY },
      baseLeft: { x: wallX, y: tipY - height / 2 },
      baseRight: { x: wallX, y: tipY + height / 2 },
    });
  }

  return triangles;
}

/**
 * Creates vertical dividers between slots.
 */
function createDividers() {
  slotWidth = canvas.width / slotCount;
  const baseY = canvas.height - slotHeight;

  for (let i = 1; i < slotCount; i++) {
    const x = i * slotWidth;
    dividers.push({
      x,
      y: baseY,
      radius: 2, // pin radius
      top: { x, y: baseY, r: 2 }, // circle for top
      side: { x, y: baseY, h: slotHeight, w: 4 }, // vertical wall
    });
  }
}

/**
 * Creates pegs in a staggered grid pattern.
 */
function createPegs() {
  const baseY = canvas.height - slotHeight - 40; // top of last row before slots

  for (let row = 0; row < rows + 1; row++) {
    // How many pegs in this row
    const pegsInRow = row % 2 === 0 ? slotCount - 1 : slotCount - 2;

    const offsetX = row % 2 === 0 ? 0 : slotWidth / 2; // offset odd rows

    for (let col = 0; col < pegsInRow; col++) {
      const x = slotWidth * (col + 1) + offsetX;
      const y = baseY - row * (pegSpacing / 2);
      pegs.push({ x, y, r: 4 }); // peg radius = 4px
    }
  }
}

// ========================================================================================
// COLLISION/PHYSICS FUNCTIONS
// ========================================================================================

/**
 * Updates puck positions and handles collisions.
 * @param {*} delta Time delta since last frame in seconds
 */
function updatePucks(delta) {
  pucks.forEach(puck => {
    if (puck.active) {
      // Apply gravity
      puck.dy += gravity * delta;
      puck.y += puck.dy * delta;

      // Update horizontal position
      puck.x += puck.dx * delta;

      // Handle peg collisions
      pegs.forEach(peg => handlePinCollision(puck, peg));

      // Handle pin collisions
      dividers.forEach(div => {
        if (handlePinCollision(puck, div.top)) return; // if collided with pin, skip divider check
        if (handleDividerCollision(puck, div.side)) return; // if collided with divider, skip further checks
      });

      leftWallTriangles.forEach(tri => handleWallTriangleCollision(puck, tri));
      rightWallTriangles.forEach(tri => handleWallTriangleCollision(puck, tri));

      // Handle vertical wall collisions
      handleVerticalWallCollision(puck);

      // Collision with ground
      handleGroundCollision(puck);
    }
  });
}

/**
 * Handles collision between a puck and a line segment defined by (x1, y1) to (x2, y2).
 * @param {*} puck Puck object with x, y, dx, dy, radius, mass, energyRetention
 * @param {*} x1 Coordinates of line start
 * @param {*} y1 Coordinates of line start
 * @param {*} x2 Coordinates of line end
 * @param {*} y2 Coordinates of line end
 * @returns
 */
function handleLineCollision(puck, x1, y1, x2, y2) {
  // Line vector
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;

  // Projection of puck center onto line
  let t = ((puck.x - x1) * dx + (puck.y - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t)); // clamp to segment

  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;

  // Distance to puck center
  const distX = puck.x - closestX;
  const distY = puck.y - closestY;
  const dist = Math.sqrt(distX * distX + distY * distY);

  if (dist < puckRadius) {
    // Play bounce sound
    playBounce(Math.sqrt(puck.dx * puck.dx + puck.dy * puck.dy));

    // Normal
    const nx = distX / dist;
    const ny = distY / dist;

    // Push puck out
    const overlap = puckRadius - dist;
    puck.x += nx * overlap;
    puck.y += ny * overlap;

    // Reflect velocity
    const dot = puck.dx * nx + puck.dy * ny;
    puck.dx -= 2 * dot * nx;
    puck.dy -= 2 * dot * ny;

    // Energy retention
    puck.dx *= puck.energyRetention;
    puck.dy *= puck.energyRetention;

    return true;
  }
  return false;
}

/**
 * Handles collision between a puck and a wall triangle.
 * @param {*} puck Puck object
 * @param {*} tri Triangle object with tip, baseLeft, and baseRight points
 */
function handleWallTriangleCollision(puck, tri) {
  if (handleLineCollision(puck, tri.tip.x, tri.tip.y, tri.baseLeft.x, tri.baseLeft.y)) return;
  handleLineCollision(puck, tri.tip.x, tri.tip.y, tri.baseRight.x, tri.baseRight.y);
}

/**
 * Handles collision between a puck and a pin (circle).
 * @param {*} puck Puck object
 * @param {*} pin Pin object with x, y, r (radius)
 * @returns true if collision occurred
 */
function handlePinCollision(puck, pin) {
  const dx = puck.x - pin.x;
  const dy = puck.y - pin.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const minDist = puckRadius + pin.r;

  if (dist < minDist) {
    // Play bounce sound
    playBounce(Math.sqrt(puck.dx * puck.dx + puck.dy * puck.dy));

    const nx = dx / (dist + 1e-6);
    const ny = dy / (dist + 1e-6);

    // Push out bigger minimum
    const overlap = Math.max(minDist - dist, 2);
    puck.x += nx * overlap;
    puck.y += ny * overlap;

    // Reflect velocity
    const dot = puck.dx * nx + puck.dy * ny;
    puck.dx -= 2 * dot * nx;
    puck.dy -= 2 * dot * ny;

    // Apply energy retention (boost if stuck)
    const speed = Math.sqrt(puck.dx * puck.dx + puck.dy * puck.dy);
    let energyFactor = puck.energyRetention;
    if (speed < 30) energyFactor = 1.2; // small boost for stuck puck
    puck.dx *= energyFactor;
    puck.dy *= energyFactor;

    if (Math.abs(nx) < 0.1) {
      // Normal is almost vertical → nudge horizontally
      puck.dx += (Math.random() < 0.5 ? -1 : 1) * 50;
    }
    // Optional: small random nudge to avoid exact vertical stuck
    if (speed < 10) {
      puck.dx += (Math.random() - 0.5) * 10;
      puck.dy += (Math.random() - 0.5) * 10;
    }

    return true;
  }

  return false;
}

/**
 * Handles collision between a puck and a wall triangle.
 * @param {*} puck Puck object
 * @param {*} wall Wall object with x, y, w, h (rectangle)
 * @returns true if collision occurred
 */
function handleDividerCollision(puck, wall) {
  // Check only vertical overlap
  if (puck.y > wall.y) {
    // Left side of wall
    if (puck.x + puckRadius > wall.x && puck.x < wall.x) {
      puck.x = wall.x - puckRadius;
      puck.dx = -puck.dx * puck.energyRetention; // reflect with energy loss
      return true;
    }
    // Right side of wall
    if (puck.x - puckRadius < wall.x && puck.x > wall.x) {
      puck.x = wall.x + puckRadius;
      puck.dx = -puck.dx * puck.energyRetention;
      return true;
    }
  }
  return false;
}

/**
 * Handles collision between a puck and the vertical walls (canvas edges).
 * @param {*} puck Puck object
 */
function handleVerticalWallCollision(puck) {
  if (puck.x - puckRadius < 0 || puck.x + puckRadius > canvas.width) {
    puck.dx = -puck.dx * puck.energyRetention;
    // Clamp position inside canvas
    puck.x = Math.max(puckRadius, Math.min(canvas.width - puckRadius, puck.x));
  }
}

/**
 * Handles collision between a puck and the ground (bottom of canvas).
 * @param {*} puck Puck object
 */
function handleGroundCollision(puck) {
  // Collision with ground
  if (puck.y + puckRadius > canvas.height) {
    // Play bounce sound
    playBounce(Math.sqrt(puck.dx * puck.dx + puck.dy * puck.dy));

    puck.y = canvas.height - puckRadius;
    const overshoot = puck.y + puckRadius - canvas.height;

    // Kinetic energy before bounce
    const KE = 0.5 * puck.mass * puck.dy * puck.dy;

    // Retain some fraction of energy
    const KE_after = KE * puck.energyRetention;

    // New velocity (upward)
    const newVy = Math.sqrt((2 * KE_after) / puck.mass);

    puck.dy = -newVy - overshoot;

    // Stop if almost no energy left
    if (newVy < 50) {
      puck.dy = 0;
      puck.active = false;
    }
  }
}

// ========================================================================================
// UTILITY FUNCTIONS
// ========================================================================================

/**
 * Plays a bounce sound with volume based on speed.
 * @param {*} speed Speed value to determine volume
 */
function playBounce(speed) {
  const sound = bounceSounds.find(s => s.paused);
  if (sound) {
    sound.currentTime = 0;
    sound.volume = 0 + speed * 0.0001; // volume based on speed
    sound.play();
  }
}

/**
 * Sets options from the form inputs.
 */
function setOptions() {
  const form = document.querySelector(".options-form");
  const inputs = form.querySelectorAll("input[type='text']");
  inputs.forEach((input, i) => {
    options[`option${i + 1}`] = input.value || `Option ${i + 1}`;
  });
}

/**
 * Calculates the mouse X position relative to the canvas, accounting for borders and padding.
 * @param {*} e MouseEvent or TouchEvent
 * @returns X coordinate relative to canvas content area
 */
function getRelativeX(e) {
  const rect = canvas.getBoundingClientRect();
  const style = getComputedStyle(canvas);

  const borderLeft = parseFloat(style.borderLeftWidth) || 0;
  const borderRight = parseFloat(style.borderRightWidth) || 0;
  const paddingLeft = parseFloat(style.paddingLeft) || 0;
  const paddingRight = parseFloat(style.paddingRight) || 0;

  let clientX;
  if (e.touches && e.touches.length > 0) {
    clientX = e.touches[0].clientX;
  } else {
    clientX = e.clientX;
  }

  // width available for drawing (exclude borders + padding)
  const contentWidth = rect.width - borderLeft - borderRight - paddingLeft - paddingRight;

  // Position inside content box
  const xInElement = clientX - rect.left - borderLeft - paddingLeft;

  // Scale into canvas coordinates
  const scaleX = canvas.width / contentWidth;
  return xInElement * scaleX;
}

/**
 * Updates the preview puck position based on mouse movement.
 * @param {*} e MouseEvent or TouchEvent
 */
function updatePreview(e) {
  const mouseX = getRelativeX(e);
  previewPuck.x = Math.max(puckRadius, Math.min(canvas.width - puckRadius, mouseX));
}

/**
 * Adds a new puck at the preview position with initial zero velocity.
 */
function addPuck() {
  pucks.push({
    x: previewPuck.x,
    y: previewPuck.y,
    dx: 0,
    dy: 0,
    mass: 1,
    energyRetention: 0.6,
    active: true,
  });
}

// ========================================================================================
// MAIN GAME LOOP
// ========================================================================================

/**
 * Main game loop using requestAnimationFrame.
 * @param {*} timestamp Timestamp provided by requestAnimationFrame
 */
function gameLoop(timestamp) {
  const delta = (timestamp - lastTime) / 1000; // seconds since last frame
  lastTime = timestamp;

  // Clear canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawWallTriangles(leftWallTriangles);
  drawWallTriangles(rightWallTriangles);

  drawSlots();
  drawPegs();
  drawPreviewPuck();
  drawPucks();
  updatePucks(delta);

  requestAnimationFrame(gameLoop);
}

// ========================================================================================
// EVENT LISTENERS
// ========================================================================================

canvas.addEventListener("mousemove", updatePreview);
canvas.addEventListener("click", addPuck);

canvas.addEventListener(
  "touchmove",
  e => {
    e.preventDefault();
    updatePreview(e);
  },
  { passive: false }
);

canvas.addEventListener(
  "touchend",
  e => {
    e.preventDefault();
    addPuck();
  },
  { passive: false }
);

// ========================================================================================
// DOMContentLoaded & INITIALIZATION
// ========================================================================================

/**
 * Initializes the game once the DOM is fully loaded.
 */
document.addEventListener("DOMContentLoaded", () => {
  const settingsBtn = document.querySelector(".settings-btn");
  const drawer = document.querySelector(".drawer");
  const optionInputs = drawer.querySelectorAll("input[type='text']");

  // Get options from local storage if available
  const savedOptions = JSON.parse(localStorage.getItem("plinkoOptions"));
  if (savedOptions) {
    optionInputs.forEach(input => {
      if (savedOptions[input.name]) {
        input.value = savedOptions[input.name];
      }
    });
  } else {
    // Save default options to local storage
    localStorage.setItem("plinkoOptions", JSON.stringify(options));
  }

  // Setup game elements
  createDividers();
  createPegs();
  setOptions();
  leftWallTriangles = createWallTriangles(0, true);
  rightWallTriangles = createWallTriangles(canvas.width, false);

  // Drawer toggle
  settingsBtn.addEventListener("click", () => {
    drawer.classList.toggle("open");
  });

  // Update options on input change
  optionInputs.forEach(input => {
    input.addEventListener("input", e => {
      options[input.name] = input.value || `Option ${input.name.slice(-1)}`;
      localStorage.setItem("plinkoOptions", JSON.stringify(options));
    });
  });

  gameLoop();
});
