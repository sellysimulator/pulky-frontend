import { useFrame, useThree } from '@react-three/fiber'
import type { Camera } from 'three'
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { HALL, type StationId } from '../sceneLayout'
import type { SceneStation } from '../sceneModel'
import { createChangeReporter, isHeld, nearestStation, stepMotion, type MotionState } from '../playerMotion'

interface PlayerControllerProps {
  motion: MutableRefObject<MotionState>
  enabled: boolean
  stations: readonly SceneStation[]
  onNearChange(near: StationId | null): void
}

/** One frame of walking: the keys and the pad held turn and move the player, and the camera follows the motion state. */
function walk(state: MotionState, camera: Camera, delta: number): void {
  if (isHeld(state)) {
    const next = stepMotion(state, delta)
    state.x = next.x
    state.z = next.z
    state.yaw = next.yaw
  }
  camera.position.set(state.x, HALL.eyeHeight, state.z)
  camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ')
}

/** Walks the camera. It sets no React state: the one report out is the change reporter's. */
export default function PlayerController({ motion, enabled, stations, onNearChange }: PlayerControllerProps): null {
  const camera = useThree((state) => state.camera)
  // Built once (lazy useState initialiser); the effect below replaces it when `onNearChange` changes.
  const [initialReport] = useState(() => createChangeReporter<StationId | null>(onNearChange, null))
  const report = useRef(initialReport)

  useEffect(() => {
    report.current = createChangeReporter<StationId | null>(onNearChange, null)
  }, [onNearChange])

  useEffect(() => {
    const { x, z, yaw, pitch } = motion.current
    camera.position.set(x, HALL.eyeHeight, z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
  }, [camera, motion])

  useFrame((_, delta) => {
    if (!enabled) return
    walk(motion.current, camera, delta)
    report.current(nearestStation(motion.current, stations))
  })

  return null
}
