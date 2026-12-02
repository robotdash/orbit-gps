package com.robotdash.orbitgps

import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * One lane in the turn banner: the arrows painted on it ("left", "straight", "slight right"…),
 * bright on a light box when the route can use it, faint when it can't. A lane with no painted
 * arrows gets a plain straight arrow. (Before 4.4 the banner showed empty boxes.)
 */
class LaneIcon(private val indications: List<String>, private val use: Boolean) : Drawable() {
    private val box = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = if (use) 0x40FFFFFF else 0x14FFFFFF }
    private val col = if (use) 0xFFFFFFFF.toInt() else 0x66FFFFFF
    private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = col; style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = col }

    override fun draw(c: Canvas) {
        val b = bounds
        val r = min(b.width(), b.height()) * 0.18f
        c.drawRoundRect(RectF(b), r, r, box)
        val s = min(b.width() * 0.75f, b.height() * 0.6f)
        val x = b.exactCenterX()
        val base = b.bottom - b.height() * 0.12f
        val top = base - 0.62f * s
        stroke.strokeWidth = s * 0.14f
        c.drawLine(x, base, x, top, stroke)
        for (ind in indications.ifEmpty { listOf("straight") }) {
            val deg = when (ind) {
                "slight right" -> 45f; "right" -> 90f; "sharp right" -> 135f
                "slight left" -> -45f; "left" -> -90f; "sharp left" -> -135f
                "uturn" -> -180f; else -> 0f
            }
            when {
                deg == 0f -> head(c, x, top - 0.12f * s, 0f, s)
                ind == "uturn" -> {
                    c.drawPath(Path().apply {
                        moveTo(x, top); quadTo(x, top - 0.4f * s, x - 0.25f * s, top - 0.4f * s)
                        quadTo(x - 0.5f * s, top - 0.4f * s, x - 0.5f * s, top + 0.05f * s)
                    }, stroke)
                    head(c, x - 0.5f * s, top + 0.2f * s, 180f, s)
                }
                else -> {
                    val rad = Math.toRadians(deg.toDouble())
                    val ex = x + (sin(rad) * s * 0.3).toFloat()
                    val ey = top - (cos(rad) * s * 0.3).toFloat() - s * 0.1f
                    c.drawPath(Path().apply { moveTo(x, top + 0.12f * s); quadTo(x, ey, ex, ey) }, stroke)
                    head(c, ex + (sin(rad) * s * 0.08).toFloat(), ey - (cos(rad) * s * 0.08).toFloat(), deg, s)
                }
            }
        }
    }

    private fun head(c: Canvas, x: Float, y: Float, deg: Float, s: Float) {
        c.save(); c.rotate(deg, x, y)
        c.drawPath(Path().apply {
            moveTo(x, y - 0.22f * s); lineTo(x + 0.2f * s, y + 0.05f * s); lineTo(x - 0.2f * s, y + 0.05f * s); close()
        }, fill)
        c.restore()
    }

    override fun setAlpha(alpha: Int) {}
    override fun setColorFilter(colorFilter: ColorFilter?) {}
    @Deprecated("Deprecated in Java") override fun getOpacity() = PixelFormat.TRANSLUCENT
}
