"use client"
import React, { useRef, useEffect, useState } from "react"
import * as THREE from "three"

// Configuration object
const DNA_CONFIG = {
  rotationSpeed: 0.4, // Speed multiplier for DNA rotation
  position: {
    x: 0, // Camera X position
    y: 0, // Camera Y position
    z: -300, // Camera Z position
  },
  rotation: {
    x: -0.3, // DNA strand X rotation (in radians)
    y: 0.8, // DNA strand Y rotation (in radians)
    z: -0.3, // DNA strand Z rotation (in radians)
    // x: 0, // DNA strand X rotation (in radians)
    // y: 0, // DNA strand Y rotation (in radians)
    // z: 0, // DNA strand Z rotation (in radians)
  },
  lightMode: {
    dnaDotColor: { r: 194 / 255, g: 122 / 255, b: 220 / 255 }, // Purple color for light mode
    backgroundColor: 0xffffff, // White background
  },
  darkMode: {
    dnaDotColor: { r: 107 / 255, g: 65 / 255, b: 116 / 255 }, // Light colors for dark mode
    backgroundColor: 0x000000, // Black background
  },
  debounceMs: 150, // Debounce time for resize events
  transitionDurationMs: 350, // Duration for color transitions when switching modes
}

// Type definitions
interface DnaEffectProps {
  width?: number
  height?: number
  className?: string
}

interface DnaHelixUniforms {
  time: {
    type: string
    value: number
  }
  baseColor: {
    type: string
    value: THREE.Vector3
  }
}

interface PostEffectUniforms {
  time: {
    type: string
    value: number
  }
  texture: {
    type: string
    value: THREE.Texture
  }
  resolution: {
    type: string
    value: THREE.Vector2
  }
}

const DnaEffect: React.FC<DnaEffectProps> = ({ className = "" }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const animationRef = useRef<number | null>(null)
  const dnaHelixRef = useRef<DnaHelix | null>(null)
  const postEffectRef = useRef<PostEffect | null>(null)
  const clockRef = useRef<THREE.Clock | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const renderTargetRef = useRef<THREE.WebGLRenderTarget | null>(null)
  const resizeTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Color transition state
  const transitionRef = useRef<{
    isTransitioning: boolean
    startTime: number
    startDotColor: THREE.Vector3
    targetDotColor: THREE.Vector3
    startBgColor: number
    targetBgColor: number
  } | null>(null)

  const [isDarkMode, setIsDarkMode] = useState<boolean | null>(null)

  // Utility function to convert degrees to radians
  const radians = (degrees: number): number => (degrees * Math.PI) / 180

  // Color interpolation utility
  const lerpColor = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    t: number
  ): THREE.Vector3 => {
    return new THREE.Vector3(
      start.x + (end.x - start.x) * t,
      start.y + (end.y - start.y) * t,
      start.z + (end.z - start.z) * t
    )
  }

  // Background color interpolation utility
  const lerpBackgroundColor = (
    start: number,
    end: number,
    t: number
  ): number => {
    const startR = (start >> 16) & 0xff
    const startG = (start >> 8) & 0xff
    const startB = start & 0xff

    const endR = (end >> 16) & 0xff
    const endG = (end >> 8) & 0xff
    const endB = end & 0xff

    const lerpR = Math.round(startR + (endR - startR) * t)
    const lerpG = Math.round(startG + (endG - startG) * t)
    const lerpB = Math.round(startB + (endB - startB) * t)

    return (lerpR << 16) | (lerpG << 8) | lerpB
  }

  // Easing function for smooth transitions
  const easeInOutCubic = (t: number): number => {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
  }

  // DNA Helix Class
  class DnaHelix extends THREE.Points {
    declare material: THREE.RawShaderMaterial
    public name: string

    constructor(isDark: boolean = true) {
      // Define Geometry
      const geometry = new THREE.BufferGeometry()

      // Define attributes of the instancing geometry
      const numHelix: number = 6000
      const numLineSpace: number = 60
      const numLine: number = 100
      const numAmount: number = numHelix + numLineSpace * numLine

      const baPositions = new THREE.BufferAttribute(
        new Float32Array(numAmount * 3),
        3
      )
      const baRadians = new THREE.BufferAttribute(
        new Float32Array(numAmount),
        1
      )
      const baRadiuses = new THREE.BufferAttribute(
        new Float32Array(numAmount),
        1
      )
      const baDelays = new THREE.BufferAttribute(new Float32Array(numAmount), 1)

      for (let i = 0; i < numHelix; i++) {
        const random: number = Math.random()
        const diff = {
          x: (Math.random() * 2 - 1) * random * 6,
          y: (Math.random() * 2 - 1) * random * 6,
          z: (Math.random() * 2 - 1) * random * 6,
        }
        baPositions.setXYZ(
          i,
          ((i / numHelix) * 2 - 1) * 150 + diff.x,
          diff.y,
          diff.z
        )
        baRadians.setX(i, radians((i / numHelix) * 900 + (i % 2) * 180))
        baRadiuses.setX(i, 18)
        baDelays.setX(i, radians(Math.random() * 360))
      }

      for (let j = 0; j < numLineSpace; j++) {
        const radianValue: number = radians((j / numLineSpace) * 900)
        for (let k = 0; k < numLine; k++) {
          const index: number = j * numLine + k + numHelix
          const random: number = Math.random()
          const diff = {
            x: (Math.random() * 2 - 1) * random * 1,
            y: (Math.random() * 2 - 1) * random * 1,
            z: (Math.random() * 2 - 1) * random * 1,
          }
          baPositions.setXYZ(
            index,
            ((j / numLineSpace) * 2 - 1) * 150 + diff.x,
            diff.y,
            diff.z
          )
          baRadians.setX(index, radianValue)
          baRadiuses.setX(index, ((k / numLine) * 2 - 1) * 18)
          baDelays.setX(index, radians(Math.random() * 360))
        }
      }

      geometry.setAttribute("position", baPositions)
      geometry.setAttribute("radian", baRadians)
      geometry.setAttribute("radius", baRadiuses)
      geometry.setAttribute("delay", baDelays)

      // Define colors based on mode using config
      const colorConfig = isDark
        ? DNA_CONFIG.darkMode.dnaDotColor
        : DNA_CONFIG.lightMode.dnaDotColor
      const baseColor = new THREE.Vector3(
        colorConfig.r,
        colorConfig.g,
        colorConfig.b
      )

      // Define Material with inline shaders
      const material = new THREE.RawShaderMaterial({
        uniforms: {
          time: {
            type: "f",
            value: 0,
          },
          baseColor: {
            type: "v3",
            value: baseColor,
          },
        } as DnaHelixUniforms,
        vertexShader: `
          attribute vec3 position;
          attribute float radian;
          attribute float radius;
          attribute float delay;

          uniform mat4 projectionMatrix;
          uniform mat4 viewMatrix;
          uniform mat4 modelMatrix;
          uniform float time;
          uniform vec3 baseColor;

          varying vec3 vColor;

          void main() {
            // coordinate transformation
            vec3 updatePosition = position
              + vec3(
                sin(time * 4.0 + delay),
                sin(radian + time * ${DNA_CONFIG.rotationSpeed}) * (radius + sin(time * 4.0 + delay)),
                cos(radian + time * ${DNA_CONFIG.rotationSpeed}) * (radius + sin(time * 4.0 + delay))
                );
            vec4 mvPosition = viewMatrix * modelMatrix * vec4(updatePosition, 1.0);
            float distanceFromCamera = length(mvPosition.xyz);
            float pointSize = 1000.0 / distanceFromCamera * 1.6;

            vColor = baseColor - vec3(delay * 0.1, 0.0, 0.0);

            gl_Position = projectionMatrix * mvPosition;
            gl_PointSize = pointSize;
          }
        `,
        fragmentShader: `
          precision highp float;

          varying vec3 vColor;

          void main() {
            // Convert PointCoord to the other vec2 has a range from -1.0 to 1.0.
            vec2 p = gl_PointCoord * 2.0 - 1.0;

            // Draw circle
            float radius = length(p);
            float opacity1 = (1.0 - smoothstep(0.5, 0.7, radius));
            float opacity2 = smoothstep(0.8, 1.0, radius) * (1.0 - smoothstep(1.0, 1.2, radius));

            gl_FragColor = vec4(vColor, (opacity1 + opacity2) * 0.5);
          }
        `,
        transparent: true,
        // blending: THREE.AdditiveBlending,
        blending: isDarkMode ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      })

      // Create Object3D
      super(geometry, material)
      this.name = "DNA Helix"
    }

    updateColors(isDark: boolean): void {
      const colorConfig = isDark
        ? DNA_CONFIG.darkMode.dnaDotColor
        : DNA_CONFIG.lightMode.dnaDotColor
      const baseColor = new THREE.Vector3(
        colorConfig.r,
        colorConfig.g,
        colorConfig.b
      )

      this.material.uniforms.baseColor.value = baseColor
      // Update blending mode based on theme
      this.material.blending = isDark
        ? THREE.AdditiveBlending
        : THREE.NormalBlending
      this.material.needsUpdate = true
    }

    render(time: number): void {
      this.material.uniforms.time.value += time
    }
  }

  // Post Effect Class
  class PostEffect {
    public uniforms: PostEffectUniforms
    public obj: THREE.Mesh<THREE.PlaneGeometry, THREE.RawShaderMaterial> | null

    constructor(texture: THREE.Texture) {
      this.uniforms = {
        time: {
          type: "f",
          value: 0,
        },
        texture: {
          type: "t",
          value: texture,
        },
        resolution: {
          type: "v2",
          value: new THREE.Vector2(),
        },
      }
      this.obj = null
    }

    createObj(): void {
      // Define Geometry
      const geometry = new THREE.PlaneGeometry(2, 2)

      // Define Material with inline shaders
      const material = new THREE.RawShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: `
          attribute vec3 position;
          attribute vec2 uv;

          varying vec2 vUv;

          void main() {
            vUv = uv;
            gl_Position = vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          precision highp float;

          uniform float time;
          uniform sampler2D texture;
          uniform vec2 resolution;

          varying vec2 vUv;

          float random2(vec2 c){
            return fract(sin(dot(c.xy ,vec2(12.9898,78.233))) * 43758.5453);
          }
          float randomNoise(vec2 p) {
            return (random2(p - vec2(sin(time))) * 2.0 - 1.0) * 0.04;
          }

          void main() {
            // Convert uv to the other vec2 has a range from -1.0 to 1.0.
            vec2 p = vUv * 2.0 - 1.0;
            vec2 ratio = 1.0 / resolution;

            // Random Noise
            float rNoise = randomNoise(vUv);

            // RGB Shift
            float texColorR = texture2D(texture, vUv - vec2((2.0 * abs(p.x) + 1.0) * ratio.x, 0.0)).r;
            float texColorG = texture2D(texture, vUv + vec2((2.0 * abs(p.x) + 1.0) * ratio.x, 0.0)).g;
            float texColorB = texture2D(texture, vUv).b;

            // Sum total of colors.
            vec3 color = vec3(texColorR, texColorG, texColorB) + rNoise;

            gl_FragColor = vec4(vec3(texColorR, texColorG, texColorB) + rNoise, 1.0);
          }
        `,
      })

      // Create Object3D
      this.obj = new THREE.Mesh(geometry, material)
      this.obj.name = "PostEffect"
    }

    resize(x: number, y: number): void {
      this.uniforms.resolution.value.set(x, y)
    }

    render(time: number): void {
      this.uniforms.time.value += time
    }
  }

  // Debounced resize handler
  const handleResize = () => {
    if (resizeTimeoutRef.current) {
      clearTimeout(resizeTimeoutRef.current)
    }

    resizeTimeoutRef.current = setTimeout(() => {
      const width = window.innerWidth
      const height = window.innerHeight

      if (rendererRef.current) {
        rendererRef.current.setSize(width, height)
      }

      if (cameraRef.current) {
        cameraRef.current.aspect = width / height
        cameraRef.current.updateProjectionMatrix()
      }

      if (renderTargetRef.current) {
        renderTargetRef.current.setSize(width, height)
      }

      if (postEffectRef.current) {
        postEffectRef.current.resize(width, height)
      }
    }, DNA_CONFIG.debounceMs)
  }

  // Check initial dark mode state
  useEffect(() => {
    const checkDarkMode = () => {
      const htmlElement = document.documentElement
      setIsDarkMode(htmlElement.classList.contains("dark"))
    }

    // Check initial state
    checkDarkMode()

    // Create MutationObserver to watch for class changes on html element
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (
          mutation.type === "attributes" &&
          mutation.attributeName === "class"
        ) {
          checkDarkMode()
        }
      })
    })

    // Start observing
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })

    // Cleanup
    return () => {
      observer.disconnect()
    }
  }, [])

  // Start color transition when dark mode changes
  useEffect(() => {
    if (dnaHelixRef.current && rendererRef.current && isDarkMode !== null) {
      // Get current colors
      const currentDotColor =
        dnaHelixRef.current.material.uniforms.baseColor.value.clone()
      const currentBgColor = rendererRef.current
        .getClearColor(new THREE.Color())
        .getHex()

      // Get target colors
      const targetColorConfig = isDarkMode
        ? DNA_CONFIG.darkMode.dnaDotColor
        : DNA_CONFIG.lightMode.dnaDotColor
      const targetDotColor = new THREE.Vector3(
        targetColorConfig.r,
        targetColorConfig.g,
        targetColorConfig.b
      )
      const targetBgColor = isDarkMode
        ? DNA_CONFIG.darkMode.backgroundColor
        : DNA_CONFIG.lightMode.backgroundColor

      // Start transition
      transitionRef.current = {
        isTransitioning: true,
        startTime: performance.now(),
        startDotColor: currentDotColor,
        targetDotColor: targetDotColor,
        startBgColor: currentBgColor,
        targetBgColor: targetBgColor,
      }
    }
  }, [isDarkMode])

  // Set initial colors after scene is ready
  useEffect(() => {
    if (dnaHelixRef.current && rendererRef.current && isDarkMode !== null) {
      // Trigger initial color update to ensure correct colors on mount
      const colorConfig = isDarkMode
        ? DNA_CONFIG.darkMode.dnaDotColor
        : DNA_CONFIG.lightMode.dnaDotColor
      const baseColor = new THREE.Vector3(
        colorConfig.r,
        colorConfig.g,
        colorConfig.b
      )

      dnaHelixRef.current.material.uniforms.baseColor.value = baseColor
      dnaHelixRef.current.material.blending = isDarkMode
        ? THREE.AdditiveBlending
        : THREE.NormalBlending
      dnaHelixRef.current.material.needsUpdate = true

      const backgroundColor = isDarkMode
        ? DNA_CONFIG.darkMode.backgroundColor
        : DNA_CONFIG.lightMode.backgroundColor
      rendererRef.current.setClearColor(backgroundColor, 1.0)
    }
  }, [dnaHelixRef.current, rendererRef.current, isDarkMode])

  // Setup resize listener
  useEffect(() => {
    window.addEventListener("resize", handleResize)

    return () => {
      window.removeEventListener("resize", handleResize)
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!canvasRef.current || isDarkMode === null) return

    // Initialize Three.js scene
    const canvas: HTMLCanvasElement = canvasRef.current
    const resolution = new THREE.Vector2(window.innerWidth, window.innerHeight)

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      canvas: canvas,
    })
    rendererRef.current = renderer

    const scene = new THREE.Scene()
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera()
    cameraRef.current = camera
    const clock = new THREE.Clock({ autoStart: false })
    clockRef.current = clock

    // For the post effect
    const renderTarget = new THREE.WebGLRenderTarget()
    renderTargetRef.current = renderTarget
    const scenePE = new THREE.Scene()
    const cameraPE = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2)

    // Create DNA helix with current dark mode state
    const dnaHelix = new DnaHelix(isDarkMode)
    dnaHelixRef.current = dnaHelix

    // Create post effect
    const postEffect = new PostEffect(renderTarget.texture)
    postEffectRef.current = postEffect
    postEffect.createObj()

    if (postEffect.obj) {
      scenePE.add(postEffect.obj)
    }

    // Setup renderer with dynamic background color using config
    const backgroundColor = isDarkMode
      ? DNA_CONFIG.darkMode.backgroundColor
      : DNA_CONFIG.lightMode.backgroundColor
    renderer.setClearColor(backgroundColor, 1.0)
    renderer.setSize(window.innerWidth, window.innerHeight)

    // Setup camera
    camera.aspect = window.innerWidth / window.innerHeight
    camera.far = 1000
    camera.position.set(
      DNA_CONFIG.position.x,
      DNA_CONFIG.position.y,
      DNA_CONFIG.position.z
    )
    camera.lookAt(new THREE.Vector3(0, 0, 0))
    camera.setFocalLength(50)
    camera.updateProjectionMatrix()

    // Apply rotations to DNA helix
    ;(dnaHelix as THREE.Object3D).rotation.set(
      DNA_CONFIG.rotation.x,
      DNA_CONFIG.rotation.y,
      DNA_CONFIG.rotation.z
    )

    // Add DNA helix to scene
    scene.add(dnaHelix)

    // Setup render target
    renderTarget.setSize(window.innerWidth, window.innerHeight)
    postEffect.resize(window.innerWidth, window.innerHeight)

    // Render function
    const render = (): void => {
      const time: number = clock.getDelta()

      // Handle color transitions
      if (transitionRef.current?.isTransitioning) {
        const now = performance.now()
        const elapsed = now - transitionRef.current.startTime
        const progress = Math.min(elapsed / DNA_CONFIG.transitionDurationMs, 1)
        const easedProgress = easeInOutCubic(progress)

        // Update DNA dot color
        const currentDotColor = lerpColor(
          transitionRef.current.startDotColor,
          transitionRef.current.targetDotColor,
          easedProgress
        )
        dnaHelix.material.uniforms.baseColor.value = currentDotColor

        // Update blending mode immediately when transition starts
        if (progress === 0) {
          dnaHelix.material.blending = (isDarkMode === null ? true : isDarkMode)
            ? THREE.AdditiveBlending
            : THREE.NormalBlending
          dnaHelix.material.needsUpdate = true
        }

        // Update background color
        const currentBgColor = lerpBackgroundColor(
          transitionRef.current.startBgColor,
          transitionRef.current.targetBgColor,
          easedProgress
        )
        renderer.setClearColor(currentBgColor, 1.0)

        // End transition if complete
        if (progress >= 1) {
          transitionRef.current.isTransitioning = false
        }
      }

      dnaHelix.render(time)

      // Render the main scene to frame buffer
      renderer.setRenderTarget(renderTarget)
      renderer.render(scene, camera)

      // Render the post effect
      postEffect.render(time)
      renderer.setRenderTarget(null)
      renderer.render(scenePE, cameraPE)
    }

    // Animation loop
    const renderLoop = (): void => {
      render()
      animationRef.current = requestAnimationFrame(renderLoop)
    }

    // Start animation
    clock.start()
    renderLoop()

    // Cleanup function
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
      clock.stop()
      renderer.dispose()
      renderTarget.dispose()
    }
  }, [isDarkMode !== null])

  // Handle window blur/focus
  useEffect(() => {
    const handleBlur = (): void => {
      if (clockRef.current) clockRef.current.stop()
    }

    const handleFocus = (): void => {
      if (clockRef.current) clockRef.current.start()
    }

    window.addEventListener("blur", handleBlur)
    window.addEventListener("focus", handleFocus)

    return () => {
      window.removeEventListener("blur", handleBlur)
      window.removeEventListener("focus", handleFocus)
    }
  }, [])

  // Don't render anything until we know the dark mode state
  if (isDarkMode === null) {
    return null
  }

  return (
    <canvas
      ref={canvasRef}
      className={`transition-all duration-300 ease-out ${className}`}
    />
  )
}

export default DnaEffect
