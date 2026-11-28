package tr.bel.ilgin.tasocagi

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AppUpdaterTest {
  @Test
  fun newerPatchMinorMajorDetected() {
    assertTrue(AppUpdater.isNewerVersion("v2.4.1", "2.4.0"))
    assertTrue(AppUpdater.isNewerVersion("2.5.0", "2.4.9"))
    assertTrue(AppUpdater.isNewerVersion("3.0.0", "2.9.9"))
  }

  @Test
  fun equalOrOlderVersionsReturnFalse() {
    assertFalse(AppUpdater.isNewerVersion("v2.4.0", "2.4.0"))
    assertFalse(AppUpdater.isNewerVersion("2.3.9", "2.4.0"))
    assertFalse(AppUpdater.isNewerVersion("invalid", "2.4.0"))
  }
}
