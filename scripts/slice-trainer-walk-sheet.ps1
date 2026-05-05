param(
  [string]$SourcePath = "public/assets/trainer/source/trainer_walk_cycle_v2.png",
  [string]$OutputDir = "public/assets/trainer/frames"
)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;

public static class PokeMoonImageTools
{
    public static void KeepLargestAlphaIsland(Bitmap bitmap)
    {
        int width = bitmap.Width;
        int height = bitmap.Height;
        int total = width * height;
        bool[] visited = new bool[total];
        int[] queue = new int[total];
        int[] component = new int[total];
        int[] largestComponent = new int[0];
        int largestCount = 0;

        for (int start = 0; start < total; start += 1)
        {
            if (visited[start])
            {
                continue;
            }

            int startX = start % width;
            int startY = start / width;
            Color startColor = bitmap.GetPixel(startX, startY);

            if (startColor.A == 0)
            {
                visited[start] = true;
                continue;
            }

            int head = 0;
            int tail = 0;
            int count = 0;
            queue[tail++] = start;
            visited[start] = true;

            while (head < tail)
            {
                int current = queue[head++];
                component[count++] = current;
                int x = current % width;
                int y = current / width;

                AddNeighbor(bitmap, visited, queue, ref tail, width, height, x - 1, y);
                AddNeighbor(bitmap, visited, queue, ref tail, width, height, x + 1, y);
                AddNeighbor(bitmap, visited, queue, ref tail, width, height, x, y - 1);
                AddNeighbor(bitmap, visited, queue, ref tail, width, height, x, y + 1);
            }

            if (count > largestCount)
            {
                largestCount = count;
                largestComponent = new int[count];
                Array.Copy(component, largestComponent, count);
            }
        }

        bool[] keep = new bool[total];

        for (int index = 0; index < largestCount; index += 1)
        {
            keep[largestComponent[index]] = true;
        }

        for (int index = 0; index < total; index += 1)
        {
            if (!keep[index])
            {
                int x = index % width;
                int y = index / width;
                Color color = bitmap.GetPixel(x, y);

                if (color.A > 0)
                {
                    bitmap.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
                }
            }
        }
    }

    public static void RemoveSmallAlphaIslands(Bitmap bitmap, int minimumArea)
    {
        int width = bitmap.Width;
        int height = bitmap.Height;
        int total = width * height;
        bool[] visited = new bool[total];
        int[] queue = new int[total];
        int[] component = new int[total];

        for (int start = 0; start < total; start += 1)
        {
            if (visited[start])
            {
                continue;
            }

            int startX = start % width;
            int startY = start / width;
            Color startColor = bitmap.GetPixel(startX, startY);

            if (startColor.A == 0)
            {
                visited[start] = true;
                continue;
            }

            int head = 0;
            int tail = 0;
            int count = 0;
            queue[tail++] = start;
            visited[start] = true;

            while (head < tail)
            {
                int current = queue[head++];
                component[count++] = current;
                int x = current % width;
                int y = current / width;

                AddNeighbor(bitmap, visited, queue, ref tail, width, height, x - 1, y);
                AddNeighbor(bitmap, visited, queue, ref tail, width, height, x + 1, y);
                AddNeighbor(bitmap, visited, queue, ref tail, width, height, x, y - 1);
                AddNeighbor(bitmap, visited, queue, ref tail, width, height, x, y + 1);
            }

            if (count < minimumArea)
            {
                for (int index = 0; index < count; index += 1)
                {
                    int pixelIndex = component[index];
                    bitmap.SetPixel(pixelIndex % width, pixelIndex / width, Color.FromArgb(0, 0, 0, 0));
                }
            }
        }
    }

    private static void AddNeighbor(Bitmap bitmap, bool[] visited, int[] queue, ref int tail, int width, int height, int x, int y)
    {
        if (x < 0 || x >= width || y < 0 || y >= height)
        {
            return;
        }

        int index = y * width + x;

        if (visited[index])
        {
            return;
        }

        visited[index] = true;

        if (bitmap.GetPixel(x, y).A > 0)
        {
            queue[tail++] = index;
        }
    }
}
"@

$resolvedSource = Resolve-Path -LiteralPath $SourcePath
$resolvedOutput = Resolve-Path -LiteralPath $OutputDir
$sourceRows = @(
  @{ Direction = "front"; Row = 0 },
  @{ Direction = "back"; Row = 1 },
  @{ Direction = "left"; Row = 2 }
)
$targetWidth = 360
$targetHeight = 444
$maxCharacterWidth = 330
$maxCharacterHeight = 414
$bottomPadding = 14

function Test-IsChromaKeyPixel {
  param([System.Drawing.Color]$Color)

  $red = [int]$Color.R
  $green = [int]$Color.G
  $blue = [int]$Color.B

  return (
    $green -gt 130 -and
    ($green - $red) -gt 60 -and
    ($green - $blue) -gt 60
  )
}

function New-TransparentCell {
  param(
    [System.Drawing.Bitmap]$Source,
    [System.Drawing.Rectangle]$Crop
  )

  $cell = New-Object System.Drawing.Bitmap $Crop.Width, $Crop.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

  for ($y = 0; $y -lt $Crop.Height; $y += 1) {
    for ($x = 0; $x -lt $Crop.Width; $x += 1) {
      $sourceColor = $Source.GetPixel($Crop.X + $x, $Crop.Y + $y)

      if (Test-IsChromaKeyPixel -Color $sourceColor) {
        $cell.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, $sourceColor.R, $sourceColor.G, $sourceColor.B))
      } else {
        $cell.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $sourceColor.R, $sourceColor.G, $sourceColor.B))
      }
    }
  }

  [PokeMoonImageTools]::KeepLargestAlphaIsland($cell)
  [PokeMoonImageTools]::RemoveSmallAlphaIslands($cell, 280)

  $minX = $Crop.Width
  $minY = $Crop.Height
  $maxX = -1
  $maxY = -1

  for ($y = 0; $y -lt $Crop.Height; $y += 1) {
    for ($x = 0; $x -lt $Crop.Width; $x += 1) {
      if ($cell.GetPixel($x, $y).A -gt 0) {
        $minX = [Math]::Min($minX, $x)
        $minY = [Math]::Min($minY, $y)
        $maxX = [Math]::Max($maxX, $x)
        $maxY = [Math]::Max($maxY, $y)
      }
    }
  }

  if ($maxX -lt 0 -or $maxY -lt 0) {
    throw "Cell at $($Crop.X),$($Crop.Y) did not contain visible character pixels."
  }

  $padding = 8
  $trimX = [Math]::Max(0, $minX - $padding)
  $trimY = [Math]::Max(0, $minY - $padding)
  $trimRight = [Math]::Min($Crop.Width - 1, $maxX + $padding)
  $trimBottom = [Math]::Min($Crop.Height - 1, $maxY + $padding)
  $trimRect = New-Object System.Drawing.Rectangle $trimX, $trimY, ($trimRight - $trimX + 1), ($trimBottom - $trimY + 1)

  return @{
    Bitmap = $cell
    Trim = $trimRect
  }
}

function Save-NormalizedFrame {
  param(
    [System.Drawing.Bitmap]$Cell,
    [System.Drawing.Rectangle]$Trim,
    [double]$Scale,
    [string]$Destination
  )

  $trimmed = $Cell.Clone($Trim, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $frame = New-Object System.Drawing.Bitmap $targetWidth, $targetHeight, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($frame)

  try {
    $graphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    $drawWidth = [Math]::Max(1, [int][Math]::Round($trimmed.Width * $Scale))
    $drawHeight = [Math]::Max(1, [int][Math]::Round($trimmed.Height * $Scale))
    $drawX = [int][Math]::Round(($targetWidth - $drawWidth) / 2)
    $drawY = [int][Math]::Round($targetHeight - $drawHeight - $bottomPadding)

    if ($drawY -lt 4) {
      $drawY = 4
    }

    $graphics.DrawImage($trimmed, $drawX, $drawY, $drawWidth, $drawHeight)
  } finally {
    $graphics.Dispose()
    $trimmed.Dispose()
  }

  [PokeMoonImageTools]::RemoveSmallAlphaIslands($frame, 280)

  try {
    $frame.Save($Destination, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $frame.Dispose()
  }
}

function Save-MirroredFrame {
  param(
    [string]$SourceFrame,
    [string]$Destination
  )

  $sourceFrameBitmap = [System.Drawing.Bitmap]::FromFile($SourceFrame)
  $frame = New-Object System.Drawing.Bitmap $sourceFrameBitmap.Width, $sourceFrameBitmap.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($frame)

  try {
    $graphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
    $graphics.DrawImage(
      $sourceFrameBitmap,
      (New-Object System.Drawing.Rectangle 0, 0, $frame.Width, $frame.Height),
      $sourceFrameBitmap.Width,
      0,
      -$sourceFrameBitmap.Width,
      $sourceFrameBitmap.Height,
      [System.Drawing.GraphicsUnit]::Pixel
    )
  } finally {
    $graphics.Dispose()
    $sourceFrameBitmap.Dispose()
  }

  try {
    $frame.Save($Destination, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $frame.Dispose()
  }
}

$source = [System.Drawing.Bitmap]::FromFile($resolvedSource.Path)

try {
  $cellWidth = $source.Width / 4
  $cellHeight = $source.Height / 4

  foreach ($rowDefinition in $sourceRows) {
    $row = [int]$rowDefinition.Row
    $direction = [string]$rowDefinition.Direction
    $cellResults = @()
    $rowMaxWidth = 1
    $rowMaxHeight = 1

    for ($column = 0; $column -lt 4; $column += 1) {
      $left = [int][Math]::Round($column * $cellWidth)
      $top = [int][Math]::Round($row * $cellHeight)
      $right = [int][Math]::Round(($column + 1) * $cellWidth)
      $bottom = [int][Math]::Round(($row + 1) * $cellHeight)
      $crop = New-Object System.Drawing.Rectangle $left, $top, ($right - $left), ($bottom - $top)
      $frameNumber = $column + 1
      $cellResult = New-TransparentCell -Source $source -Crop $crop
      $rowMaxWidth = [Math]::Max($rowMaxWidth, $cellResult.Trim.Width)
      $rowMaxHeight = [Math]::Max($rowMaxHeight, $cellResult.Trim.Height)
      $cellResults += @{
        Bitmap = $cellResult.Bitmap
        Trim = $cellResult.Trim
        FrameNumber = $frameNumber
      }
    }

    $rowScale = [Math]::Min($maxCharacterWidth / $rowMaxWidth, $maxCharacterHeight / $rowMaxHeight)

    foreach ($cellResult in $cellResults) {
      $frameNumber = [int]$cellResult.FrameNumber
      $outputName = "trainer_walk_${direction}_${frameNumber}.png"
      $outputPath = Join-Path $resolvedOutput.Path $outputName

      try {
        Save-NormalizedFrame -Cell $cellResult.Bitmap -Trim $cellResult.Trim -Scale $rowScale -Destination $outputPath
        Write-Host "Wrote $outputName"
      } finally {
        $cellResult.Bitmap.Dispose()
      }
    }
  }

  for ($frameNumber = 1; $frameNumber -le 4; $frameNumber += 1) {
    $leftFrame = Join-Path $resolvedOutput.Path "trainer_walk_left_${frameNumber}.png"
    $rightFrame = Join-Path $resolvedOutput.Path "trainer_walk_right_${frameNumber}.png"
    Save-MirroredFrame -SourceFrame $leftFrame -Destination $rightFrame
    Write-Host "Wrote trainer_walk_right_${frameNumber}.png (mirrored)"
  }
} finally {
  $source.Dispose()
}
