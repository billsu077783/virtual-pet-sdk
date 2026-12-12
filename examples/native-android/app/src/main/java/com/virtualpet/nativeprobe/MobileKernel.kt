package com.virtualpet.nativeprobe
/** Internal native handle. Verified asset bytes are supplied only by the exact SHA gate. */
internal class MobileKernel(source: ByteArray, verifiedAsset: ByteArray? = null) : AutoCloseable {
    companion object { init { System.loadLibrary("fmc_mobile") } }
    private var handle = nativeCreate(source,verifiedAsset).also { check(it != 0L) { "Native kernel init failed" } }
    val frame: FloatArray
    val layout: String
    init {
        try { val width=nativeWidth(handle);check(width==if(verifiedAsset!=null)851 else 18)
            frame=FloatArray(width);layout=checkNotNull(nativeLayout(handle))
        } catch(e: Throwable){close();throw e}
    }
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
    private external fun nativeCreate(source: ByteArray,verifiedAsset: ByteArray?): Long
    private external fun nativeWidth(handle: Long): Int
    private external fun nativeLayout(handle: Long): String?
    private external fun nativeCommand(handle: Long, op: Int, value: Double): Int
    private external fun nativeStep(handle: Long, dt: Double, output: FloatArray): Boolean
    private external fun nativeDestroy(handle: Long)
}
