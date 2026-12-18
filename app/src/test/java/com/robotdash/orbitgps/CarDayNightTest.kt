package com.robotdash.orbitgps

import com.robotdash.orbitgps.car.CarMapRenderer
import org.junit.Assert.assertEquals
import org.junit.Test

/** Dec 17 rejection ("No night mode"): on Automatic the car map follows the car's day/night switch, and only that. */
class CarDayNightTest {
    @Test fun automaticFollowsTheCar() {
        assertEquals(false, CarMapRenderer.nightFor(Settings.Theme.AUTO, carDark = false))
        assertEquals(true, CarMapRenderer.nightFor(Settings.Theme.AUTO, carDark = true))
    }

    @Test fun alwaysDayOrNightStillWins() {
        assertEquals(false, CarMapRenderer.nightFor(Settings.Theme.DAY, carDark = true))
        assertEquals(true, CarMapRenderer.nightFor(Settings.Theme.NIGHT, carDark = false))
    }
}
