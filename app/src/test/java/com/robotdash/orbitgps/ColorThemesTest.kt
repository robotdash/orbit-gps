package com.robotdash.orbitgps

import android.view.ContextThemeWrapper
import android.view.LayoutInflater
import android.widget.FrameLayout
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Every colour theme fills every colour slot, and the themed screens still inflate with it. */
@RunWith(RobolectricTestRunner::class)
class ColorThemesTest {
    private val slots = intArrayOf(R.attr.orbitBrand, R.attr.orbitAccent, R.attr.orbitPanel, R.attr.orbitSearch, R.attr.orbitTile,
        R.attr.orbitTileEdge, R.attr.orbitTileHot, R.attr.orbitBanner, R.attr.orbitBannerDark, R.attr.orbitSubtext)

    @Test fun everyThemeHasEveryColourAndTheyDiffer() {
        val app = ApplicationProvider.getApplicationContext<android.content.Context>()
        val seen = HashSet<Int>()
        for (t in Settings.Colors.entries) {
            val c = ContextThemeWrapper(app, t.style)
            for (a in slots) assertNotEquals("${t.name} slot $a", 0, c.themeColor(a))
            seen += c.themeColor(R.attr.orbitBrand)
        }
        assertEquals("each theme has its own button colour", Settings.Colors.entries.size, seen.size)
    }

    @Test fun themedLayoutsInflateInEveryTheme() {
        val app = ApplicationProvider.getApplicationContext<android.content.Context>()
        for (t in Settings.Colors.entries) {
            val inf = LayoutInflater.from(ContextThemeWrapper(app, t.style))
            val parent = FrameLayout(app)
            for (l in intArrayOf(R.layout.dialog_turns, R.layout.item_place, R.layout.item_turn)) inf.inflate(l, parent, false)
            ContextThemeWrapper(app, t.style).getDrawable(R.drawable.category_tile)!!
            ContextThemeWrapper(app, t.style).getDrawable(R.drawable.panel_bg)!!
            ContextThemeWrapper(app, t.style).getDrawable(R.drawable.chip_bg)!!
        }
    }

    @Test fun choiceIsRemembered() {
        val s = Settings(ApplicationProvider.getApplicationContext())
        assertEquals(Settings.Colors.MIDNIGHT, s.colors)
        s.colors = Settings.Colors.SUNSET
        assertEquals(Settings.Colors.SUNSET, Settings(ApplicationProvider.getApplicationContext()).colors)
        s.marker = Settings.Marker.ORBIT
        assertEquals(Settings.Marker.ORBIT, Settings(ApplicationProvider.getApplicationContext()).marker)
    }
}
