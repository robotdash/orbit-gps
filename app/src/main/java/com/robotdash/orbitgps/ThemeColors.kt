package com.robotdash.orbitgps

import android.content.Context
import android.util.TypedValue

/** A colour from the current colour theme (attrs_theme.xml / themes.xml), e.g. [R.attr.orbitAccent]. */
fun Context.themeColor(attr: Int): Int {
    val v = TypedValue()
    theme.resolveAttribute(attr, v, true)
    return v.data
}
