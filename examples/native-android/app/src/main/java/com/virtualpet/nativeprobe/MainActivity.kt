package com.virtualpet.nativeprobe

import android.app.Activity
import android.os.Bundle
import android.view.Choreographer
import android.view.TextureView
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import com.google.android.filament.utils.ModelViewer
import com.google.android.filament.utils.Utils
import java.nio.ByteBuffer
import org.json.JSONObject
import java.security.MessageDigest

/**
 * Native Filament qualification only. No HTML, WebView, JS bridge or network.
 * ModelViewer owns its engine and destroys it on view detach.
 * The authored animation preview is NOT the FMC three-system runtime.
 */
class MainActivity : Activity() {
    private lateinit var texture: TextureView
    private lateinit var label: TextView
    private var viewer: ModelViewer? = null
    private var running = false
    private var resumed = false
    private var paused = false
    private var dead = false
    private var lastNanos = 0L
    private var time = 0.0
    private var clip = -1
    private var finalPose: JSONObject? = null
    private var overridePose = false
    private var kernel: MobileKernel? = null
    private var jointInstance = 0
    private var morphInstance = 0
    private val kernelMatrix = FloatArray(16)
    private val kernelWeight = FloatArray(1)
    private val frames = Choreographer.getInstance()
    private val callback = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
            if (!running || dead) return
            val v = viewer ?: return
            try {
                val delta = if (lastNanos == 0L) 0.0 else (frameTimeNanos-lastNanos)/1e9
                lastNanos = frameTimeNanos
                if (!paused && delta in 0.0..0.25) time += delta.coerceAtMost(0.12)
                v.animator?.let { a ->
                    if (clip >= 0 && clip < a.animationCount) {
                        val duration = a.getAnimationDuration(clip)
                        if (duration > 0f) a.applyAnimation(clip, (time % duration.toDouble()).toFloat())
                    }
                    if (overridePose) finalPose?.let { applyPose(v, it) }
                    else kernel?.let { k ->
                        k.step(if (!paused && delta in 0.0..0.25) delta.coerceAtMost(0.12) else 0.0)
                        k.frame.copyInto(kernelMatrix,0,1,17)
                        kernelWeight[0] = k.frame[17]
                        v.engine.transformManager.setTransform(jointInstance,kernelMatrix)
                        v.engine.renderableManager.setMorphWeights(morphInstance,kernelWeight,0)
                    }
                    a.updateBoneMatrices()
                }
                v.render(frameTimeNanos)
                if (running) frames.postFrameCallback(this)
            } catch (e: Exception) {
                stop()
                label.text = "Native frame failed: " + e.message
            }
        }
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Utils.init()
        texture = TextureView(this)
        label = TextView(this).apply { text = "Loading native diagnostic asset" }
        val pause = Button(this).apply {
            text = "Pause / resume"
            setOnClickListener { paused = !paused; lastNanos = 0L }
        }
        val poseButton = Button(this).apply {
            text = "Synthetic final pose override"
            isEnabled = false
            setOnClickListener { overridePose = !overridePose; lastNanos = 0L }
        }
        val impulse = Button(this).apply {
            text = "Shared runtime tail impulse"
            isEnabled = false
            setOnClickListener { try { kernel?.command(2,.8) } catch (e: Exception) { stop();label.text = e.message } }
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(label)
            addView(texture, LinearLayout.LayoutParams(-1,0,1f))
            addView(pause)
            addView(poseButton)
            addView(impulse)
        })
        texture.post {
            if (dead) return@post
            try {
                val available = assets.list("")?.contains("fmc144.glb") == true
                val name = if (available) "fmc144.glb" else "native-probe.glb"
                val bytes = assets.open(name).use { it.readBytes() }
                if (available) {
                    val hash = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it.toInt() and 255) }
                    check(bytes.size == 36344340 && hash == "9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16") { "FMC144 integrity failure" }
                }
                val v = ModelViewer(texture)
                viewer = v
                val buffer = ByteBuffer.allocateDirect(bytes.size).apply { put(bytes); flip() }
                v.loadModelGlb(buffer)
                check(v.asset != null) { "Native GLB rejected" }
                v.transformToUnitCube()
                val a = v.animator
                if (a != null) {
                    for (i in 0 until a.animationCount) {
                        if (a.getAnimationName(i) == (if (available) "FMC119_Idle_D" else "NativeProbe")) { clip = i; break }
                    }
                    check(clip >= 0) { "Expected diagnostic clip missing" }
                }
                if (!available) {
                    finalPose = JSONObject(assets.open("native-pose.json").bufferedReader().use { it.readText() })
                    val asset = checkNotNull(v.asset)
                    val joints = asset.getEntitiesByName("ProbeJoint")
                    val meshes = asset.getEntitiesByName("ProbeMesh")
                    check(joints.size == 1 && meshes.size == 1)
                    jointInstance = v.engine.transformManager.getInstance(joints[0])
                    morphInstance = v.engine.renderableManager.getInstance(meshes[0])
                    check(jointInstance != 0 && morphInstance != 0 && v.engine.renderableManager.getMorphTargetCount(morphInstance) == 1)
                    kernel = MobileKernel(assets.open("fmc-mobile.js").use { it.readBytes() }).also { k ->
                        try { k.command(1);k.command(3);k.step(0.0) } catch (e: Exception) { k.close();throw e }
                    }
                    poseButton.isEnabled = true
                    impulse.isEnabled = true
                }
                label.text = if (available) "FMC144 native authored clip probe (not runtime parity)" else "Shared Runtime → native GPU (synthetic projection, not the dragon)"
                if (resumed) start()
            } catch (e: Throwable) {
                stop();kernel?.close();kernel=null
                label.text = "Native load failed: " + e.message
            }
        }
    }
    // Validate entire diagnostic packet before mutating native transform or morph state.
    private fun applyPose(v: ModelViewer, packet: JSONObject) {
        check(packet.getInt("version") == 1)
        val asset = checkNotNull(v.asset)
        val tm = v.engine.transformManager
        val rm = v.engine.renderableManager
        val locals = mutableListOf<Pair<Int, FloatArray>>()
        val morphs = mutableListOf<Pair<Int, FloatArray>>()
        val seen = mutableSetOf<String>()
        val ts = packet.getJSONArray("transforms")
        for (i in 0 until ts.length()) {
            val item = ts.getJSONObject(i)
            val name = item.getString("name")
            check(seen.add(name))
            val entities = asset.getEntitiesByName(name)
            check(entities.size == 1)
            val instance = tm.getInstance(entities[0])
            check(instance != 0)
            val values = item.getJSONArray("matrix")
            check(values.length() == 16)
            val matrix = FloatArray(16) { values.getDouble(it).toFloat() }
            check(matrix.all { it.isFinite() })
            locals.add(instance to matrix)
        }
        seen.clear()
        val ms = packet.getJSONArray("morphs")
        for (i in 0 until ms.length()) {
            val item = ms.getJSONObject(i)
            val name = item.getString("name")
            check(seen.add(name))
            val entities = asset.getEntitiesByName(name)
            check(entities.size == 1)
            val instance = rm.getInstance(entities[0])
            check(instance != 0)
            val values = item.getJSONArray("weights")
            check(values.length() > 0 && values.length() == rm.getMorphTargetCount(instance))
            val weights = FloatArray(values.length()) { values.getDouble(it).toFloat() }
            check(weights.all { it.isFinite() })
            morphs.add(instance to weights)
        }
        for ((instance, matrix) in locals) tm.setTransform(instance, matrix)
        for ((instance, weights) in morphs) rm.setMorphWeights(instance, weights, 0)
    }
    private fun start() {
        if (running || dead || viewer == null) return
        running = true
        lastNanos = 0L
        frames.postFrameCallback(callback)
    }
    private fun stop() {
        running = false
        frames.removeFrameCallback(callback)
        lastNanos = 0L
    }
    override fun onResume() { super.onResume(); resumed=true; start() }
    override fun onPause() { resumed=false; stop(); super.onPause() }
    override fun onDestroy() {
        dead=true
        stop()
        // ModelViewer's detach listener owns native engine destruction.
        kernel?.close();kernel=null
        viewer=null
        super.onDestroy()
    }
}
