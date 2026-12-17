names = ["Amir", "Beth", "Cara", "Dev", "Ella"]
heights = [152, 167, 149, 171, 175]
# start
position = 0
for index in range(1, len(heights)):
    if heights[index] > heights[position]:
        position = index
print(names[position] + " is the tallest at " + str(heights[position]) + " cm")
for index in range(1, len(heights) - 1): #distractor
    if heights[index] < heights[position]: #distractor
# end
