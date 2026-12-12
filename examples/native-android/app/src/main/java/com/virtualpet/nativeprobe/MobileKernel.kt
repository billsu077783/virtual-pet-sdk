package com.virtualpet.nativeprobe
/** Synthetic-only native computation handle; created, stepped and destroyed on UI thread. */
internal class MobileKernel(source: ByteArray) : AutoCloseable {
    companion object { init { System.loadLibrary("fmc_mobile") } }
    private var handle = nativeCreate(source).also { check(it != 0L) { "Native kernel init/layout failed" } }
    val frame = FloatArray(18)
    fun command(op: Int, value: Double = 0.0): Boolean {
        check(handle != 0L)
        val result = nativeCommand(handle, op, value)
        check(result >= 0) { "Native kernel command failed" }
        return result == 1
    }
    fun step(dt: Double) {
        check(handle != 0L && nativeStep(handle, dt, frame)) { "Native kernel frame failed" }
    }
    override fun close() { if (handle != 0L) { nativeDestroy(handle); handle = 0L } }
    private external fun nativeCreate(source: ByteArray): Long
    private external fun nativeCommand(handle: Long, op: Int, value: Double): Int
    private external fun nativeStep(handle: Long, dt: Double, output: FloatArray): Boolean
    private external fun nativeDestroy(handle: Long)
}
