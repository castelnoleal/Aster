package com.pocketpal.notices

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.util.TimeZone

class NoticesTest {
    private val today = 20_815L
    private val lines = listOf("one", "two", "three")

    @Test
    fun `evening stays quiet on a day Aster was opened`() {
        assertNull(Notices.eveningLine(lines, today, today))
        assertNull(Notices.eveningLine(emptyList(), -1, today))
    }

    @Test
    fun `evening lines take turns`() {
        val first = Notices.eveningLine(lines, today - 1, today)
        assertNotEquals(first, Notices.eveningLine(lines, today - 1, today + 1))
        assertEquals(first, Notices.eveningLine(lines, -1, today + 3))
    }

    @Test
    fun `a day ends at the phone's own midnight`() {
        val manila = TimeZone.getTimeZone("Asia/Manila")
        val midnight = 1_798_387_200_000L
        assertEquals(Notices.today(midnight, manila), Notices.today(midnight - 1, manila) + 1)
    }

    @Test
    fun `the wait always ends at seven`() {
        assertEquals(60_000L, Notices.untilEvening(18, 59))
        assertEquals(24 * 3_600_000L, Notices.untilEvening(19, 0))
        assertEquals(19 * 3_600_000L, Notices.untilEvening(0, 0))
    }
}
